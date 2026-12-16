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
  normalizePlate,
  normalizeVin,
} from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import {
  buildZeroKnowledgeSessionView,
  expireStaleWorkOrders,
  WORK_ORDER_TTL_HOURS,
} from "@/lib/work-order-access";

const openWorkOrderSchema = z
  .object({
    vin: z.string().optional(),
    plate: z.string().optional(),
  })
  .refine(
    (d) =>
      (d.vin && normalizeVin(d.vin).length === 17) ||
      (d.plate && normalizePlate(d.plate).length >= 5),
    {
      message: "Geçerli bir 17 haneli Şase No veya Plaka giriniz.",
    }
  );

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

    const cleanVin = parsed.data.vin ? normalizeVin(parsed.data.vin) : "";
    const cleanPlate = parsed.data.plate ? normalizePlate(parsed.data.plate) : "";

    const vinHash = cleanVin.length === 17 ? computeHmacHash(cleanVin) : null;
    const plateHash = cleanPlate.length >= 5 ? computeHmacHash(cleanPlate) : null;

    // Look up by vinHash first, then fallback to plateHash
    let vehicle = vinHash
      ? await prisma.vehicle.findUnique({
          where: { vinHash },
          select: { id: true, plateHash: true, ownerId: true },
        })
      : null;

    const matchedByVin = Boolean(vehicle);

    if (!vehicle && plateHash) {
      vehicle = await prisma.vehicle.findFirst({
        where: { plateHash },
        select: { id: true, plateHash: true, ownerId: true },
      });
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

    // Plate Change Detection: only when vehicle has a registered owner
    let plateChangeDetected = false;
    if (
      vehicle.ownerId !== null &&
      matchedByVin &&
      plateHash &&
      plateHash !== vehicle.plateHash
    ) {
      plateChangeDetected = true;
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
