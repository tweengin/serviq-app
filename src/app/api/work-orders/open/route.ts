import { NextResponse } from "next/server";
import {
  PlateChangeStatus,
  UserRole,
  WorkOrderStatus,
} from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  computeHmacHash,
  encryptSensitive,
} from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { TR_PLATE_REGEX, VIN_ISO_REGEX } from "@/lib/format-validation";
import {
  buildZeroKnowledgeSessionView,
  expireStaleWorkOrders,
  WORK_ORDER_TTL_HOURS,
} from "@/lib/work-order-access";

const openWorkOrderSchema = z
  .object({
    vin: z
      .string()
      .optional()
      .transform((v) =>
        v ? v.trim().toUpperCase().replace(/[\s-]+/g, "") : ""
      ),
    plate: z
      .string()
      .optional()
      .transform((p) =>
        p ? p.trim().toUpperCase().replace(/[\s-]+/g, "") : ""
      ),
  })
  .superRefine((d, ctx) => {
    if (!d.vin && !d.plate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Geçerli bir 17 haneli Şase No veya Plaka giriniz.",
      });
      return;
    }
    if (d.vin && !VIN_ISO_REGEX.test(d.vin)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Şase No (VIN) 17 hane olmalı ve I, O, Q harfleri içermemelidir.",
      });
    }
    if (d.plate && !TR_PLATE_REGEX.test(d.plate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Plaka Türkiye formatına uygun olmalıdır (örn. 34ABC123).",
      });
    }
  });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (
    user.role !== UserRole.SERVICE_ADMIN &&
    user.role !== UserRole.PLATFORM_ADMIN
  ) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const serviceCenter =
    user.serviceCenters[0] ??
    (user.role === UserRole.PLATFORM_ADMIN
      ? await prisma.serviceCenter.findFirst({ orderBy: { createdAt: "asc" } })
      : null);

  if (!serviceCenter) {
    return NextResponse.json(
      { error: "Hesabınıza bağlı bir servis işletmesi bulunamadı." },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const parsed = openWorkOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz okutma verisi." },
        { status: 400 }
      );
    }

    const cleanVin = parsed.data.vin || "";
    const cleanPlate = parsed.data.plate || "";

    const vinHash = cleanVin.length === 17 ? computeHmacHash(cleanVin) : null;
    const plateHash = cleanPlate.length >= 5 ? computeHmacHash(cleanPlate) : null;

    let vehicle: { id: string; plateHash: string; ownerId: string | null } | null = null;
    let matchedByVin = false;
    let matchedByPlateOnly = false;

    if (vinHash) {
      // VIN is the immutable identity: when VIN is provided, NEVER fall back to opening another vehicle by plate!
      vehicle = await prisma.vehicle.findUnique({
        where: { vinHash },
        select: { id: true, plateHash: true, ownerId: true },
      });
      matchedByVin = Boolean(vehicle);

      if (!vehicle) {
        if (plateHash) {
          const conflictByPlate = await prisma.vehicle.findFirst({
            where: { plateHash },
            select: { id: true, brand: true, model: true, year: true },
          });
          if (conflictByPlate) {
            const label = `${conflictByPlate.year} ${conflictByPlate.brand} ${conflictByPlate.model}`;
            return NextResponse.json(
              {
                code: "PLATE_BELONGS_TO_DIFFERENT_VIN",
                canOnboardWithPlateTransfer: true,
                conflictVehicleLabel: label,
                error: `Bu plaka sistemde farklı bir şase numarasına (${label}) kayıtlı. Şase numarasını hatalı girmiş olabilirsiniz — ya da bu plaka yeni bir araca devredildiyse yeni araç olarak kaydedebilirsiniz.`,
              },
              { status: 409 }
            );
          }
        }

        return NextResponse.json(
          {
            code: "VEHICLE_NOT_FOUND",
            canOnboard: true,
            error:
              "Bu araç sistemde kayıtlı değil — Sisteme ilk kez ekleyip bakım başlatın.",
          },
          { status: 404 }
        );
      }
    } else if (plateHash) {
      const matches = await prisma.vehicle.findMany({
        where: { plateHash },
        select: { id: true, plateHash: true, ownerId: true },
        take: 2,
      });

      if (matches.length === 0) {
        return NextResponse.json(
          {
            code: "VEHICLE_NOT_FOUND",
            canOnboard: true,
            error:
              "Bu araç sistemde kayıtlı değil — Sisteme ilk kez ekleyip bakım başlatın.",
          },
          { status: 404 }
        );
      }

      if (matches.length > 1) {
        return NextResponse.json(
          {
            code: "PLATE_AMBIGUOUS_VIN_REQUIRED",
            error:
              "Bu plaka birden fazla kayıtla eşleşiyor. Doğru aracı açmak için lütfen ruhsattan 17 haneli Şase No (VIN) giriniz.",
          },
          { status: 409 }
        );
      }

      vehicle = matches[0];
      matchedByPlateOnly = true;
    }

    if (!vehicle) {
      return NextResponse.json(
        {
          code: "VEHICLE_NOT_FOUND",
          canOnboard: true,
          error:
            "Bu araç sistemde kayıtlı değil — Sisteme ilk kez ekleyip bakım başlatın.",
        },
        { status: 404 }
      );
    }

    // Plate Change Detection for BOTH owned and unclaimed vehicles (never leaks old plate!)
    let plateChangeDetected = false;
    let plateChangeMode: "OWNER_PROPOSAL_SENT" | "UNCLAIMED_MISMATCH" | null = null;

    if (matchedByVin && plateHash && plateHash !== vehicle.plateHash) {
      plateChangeDetected = true;
      if (vehicle.ownerId !== null) {
        plateChangeMode = "OWNER_PROPOSAL_SENT";
        const existingProposal = await prisma.plateChangeProposal.findFirst({
          where: {
            vehicleId: vehicle.id,
            newPlateHash: plateHash,
            status: PlateChangeStatus.PENDING,
          },
          select: { id: true },
        });

        if (!existingProposal) {
          await prisma.plateChangeProposal.create({
            data: {
              vehicleId: vehicle.id,
              proposedByServiceId: serviceCenter.id,
              newPlateEncrypted: encryptSensitive(cleanPlate),
              newPlateHash: plateHash,
              status: PlateChangeStatus.PENDING,
            },
          });
        }
      } else {
        plateChangeMode = "UNCLAIMED_MISMATCH";
      }
    }

    await expireStaleWorkOrders(serviceCenter.id);

    const existingSession = await prisma.workOrderSession.findFirst({
      where: {
        vehicleId: vehicle.id,
        serviceCenterId: serviceCenter.id,
        status: WorkOrderStatus.ACTIVE,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });

    const sessionId =
      existingSession?.id ??
      (
        await prisma.workOrderSession.create({
          data: {
            vehicleId: vehicle.id,
            serviceCenterId: serviceCenter.id,
            status: WorkOrderStatus.ACTIVE,
            expiresAt: new Date(
              Date.now() + WORK_ORDER_TTL_HOURS * 60 * 60 * 1000
            ),
          },
          select: { id: true },
        })
      ).id;

    const sessionView = await buildZeroKnowledgeSessionView(
      sessionId,
      serviceCenter
    );

    return NextResponse.json({
      ok: true,
      plateChangeDetected,
      plateChangeMode,
      matchedByPlateOnly,
      session: sessionView,
    });
  } catch (error) {
    console.error("open work order error:", error);
    return NextResponse.json(
      { error: "İş emri oturumu açılamadı." },
      { status: 500 }
    );
  }
}
