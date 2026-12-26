import { NextResponse } from "next/server";
import {
  ConsentScope,
  ConsentStatus,
  PlateChangeStatus,
  UserRole,
  VehicleBodyType,
} from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import {
  decryptSensitive,
  maskVinForOwner,
  prepareVehicleIdentifiers,
} from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { parseCategoryGroups } from "@/lib/maintenance-categories";
import { inferBodyType } from "@/lib/vehicle-catalog";
import { TR_PLATE_REGEX, VIN_ISO_REGEX } from "@/lib/vehicle-validation";

const createVehicleSchema = z.object({
  vin: z
    .string()
    .transform((v) => v.trim().toUpperCase().replace(/[\s-]+/g, ""))
    .refine(
      (v) => VIN_ISO_REGEX.test(v),
      "Şase numarası geçerli 17 karakter olmalıdır (I, O, Q harfleri kullanılmaz)."
    ),
  plate: z
    .string()
    .transform((p) => p.trim().toUpperCase().replace(/[\s-]+/g, ""))
    .refine(
      (p) => TR_PLATE_REGEX.test(p),
      "Geçerli bir Türkiye plakası giriniz (örn. 34ABC123)."
    ),
  brand: z.string().trim().min(2, "Marka zorunludur.").max(40),
  model: z.string().trim().min(1, "Model zorunludur.").max(50),
  year: z.coerce
    .number()
    .int()
    .min(1980, "Geçerli bir model yılı giriniz.")
    .max(2028, "Geçerli bir model yılı giriniz."),
  currentKm: z.coerce.number().int().min(0).max(2000000),
  fuelType: z
    .enum(["BENZIN", "DIZEL", "LPG", "HIBRIT", "ELEKTRIK"])
    .optional(),
  bodyType: z.enum(["HATCHBACK", "SEDAN", "SUV", "COMMERCIAL"]).optional(),
  shareHistoryWithPro: z.boolean().optional().default(true),
  ruhsatConfirmed: z.boolean().optional().default(true),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== UserRole.OWNER && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const vehicles = await prisma.vehicle.findMany({
    where: { ownerId: user.id },
    include: {
      consents: {
        where: { scope: ConsentScope.SERVICE_HISTORY_READ },
        orderBy: { grantedAt: "desc" },
        take: 1,
      },
      plateChangeProposals: {
        where: { status: PlateChangeStatus.PENDING },
        include: {
          proposedByService: { select: { name: true, city: true, district: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      maintenanceRecords: {
        orderBy: { performedAt: "desc" },
        take: 10,
        include: {
          serviceCenter: { select: { name: true, city: true, district: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const payload = vehicles.map((v) => {
    const ownerPlate = decryptSensitive(v.plateEncrypted);
    const ownerVin = decryptSensitive(v.vinEncrypted);
    const nextServiceRecord = v.maintenanceRecords.find((r) => r.nextServiceKm !== null);

    return {
      id: v.id,
      brand: v.brand,
      model: v.model,
      year: v.year,
      bodyType: v.bodyType,
      currentKm: v.currentKm,
      displayPlate: ownerPlate,
      maskedVin: maskVinForOwner(ownerVin),
      nextServiceKm: nextServiceRecord?.nextServiceKm ?? null,
      shareHistoryConsent: v.consents[0]?.status === ConsentStatus.ACTIVE,
      pendingPlateProposals: v.plateChangeProposals.map((p) => ({
        id: p.id,
        proposedPlate: decryptSensitive(p.newPlateEncrypted),
        serviceName: p.proposedByService.name,
        serviceLocation: `${p.proposedByService.district}, ${p.proposedByService.city}`,
        createdAt: p.createdAt,
      })),
      records: v.maintenanceRecords.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        categoryGroups: parseCategoryGroups(r.categoryItemsJson),
        kmAtService: r.kmAtService,
        source: r.source,
        performedAt: r.performedAt,
        serviceName: r.serviceCenter?.name ?? "Araç Sahibi Beyanı",
      })),
    };
  });

  return NextResponse.json({ vehicles: payload });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== UserRole.OWNER && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createVehicleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Araç bilgileri geçersiz." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const identifiers = prepareVehicleIdentifiers(data.vin, data.plate);

    const existing = await prisma.vehicle.findUnique({
      where: { vinHash: identifiers.vinHash },
      select: {
        id: true,
        ownerId: true,
        plateHash: true,
        brand: true,
        model: true,
        year: true,
        currentKm: true,
        _count: { select: { maintenanceRecords: true } },
      },
    });

    if (existing && existing.ownerId !== null) {
      if (existing.ownerId === user.id) {
        return NextResponse.json(
          {
            code: "ALREADY_OWNED_BY_SELF",
            error: "Bu araç zaten hesabınızda kayıtlı.",
          },
          { status: 409 }
        );
      }

      return NextResponse.json(
        {
          code: "VEHICLE_OWNED_BY_OTHER",
          canRequestClaim: true,
          claimReason: "OWNED_BY_OTHER",
          vehicleSummary: {
            brand: existing.brand,
            model: existing.model,
            year: existing.year,
          },
          error:
            "Bu şase numarası başka bir kullanıcıya kayıtlı (örn. 2. el satış). Ruhsat veya noter satış belgesiyle sahiplik devri talebi başlatabilirsiniz.",
        },
        { status: 409 }
      );
    }

    // Check plate collision against a different VIN when adding a brand-new VIN
    if (!existing) {
      const existingByPlate = await prisma.vehicle.findFirst({
        where: { plateHash: identifiers.plateHash },
        select: {
          id: true,
          ownerId: true,
          brand: true,
          model: true,
          year: true,
        },
      });

      if (existingByPlate) {
        if (existingByPlate.ownerId === user.id) {
          return NextResponse.json(
            {
              code: "PLATE_IN_USE_BY_SELF",
              error:
                "Bu plaka hesabınızdaki başka bir araçta kayıtlı görünüyor.",
            },
            { status: 409 }
          );
        }

        return NextResponse.json(
          {
            code: "PLATE_IN_USE_BY_OTHER_VIN",
            canRequestClaim: true,
            claimReason: "PLATE_COLLISION",
            vehicleSummary: {
              brand: existingByPlate.brand,
              model: existingByPlate.model,
              year: existingByPlate.year,
            },
            error:
              "Bu plaka sistemde farklı bir şase numarasına bağlı görünüyor. Plaka yeni aracınıza devredildiyse ruhsat fotoğrafıyla doğrulama talebi oluşturabilirsiniz.",
          },
          { status: 409 }
        );
      }
    }

    const bodyType = (data.bodyType ??
      inferBodyType(data.brand, data.model, "SEDAN")) as VehicleBodyType;

    // Auto-claim existing service-onboarded vehicle (ownerId === null) ONLY when BOTH VIN and Plate match
    if (existing && existing.ownerId === null) {
      if (existing.plateHash !== identifiers.plateHash) {
        return NextResponse.json(
          {
            code: "UNCLAIMED_PLATE_MISMATCH",
            canRequestClaim: true,
            claimReason: "UNCLAIMED_PLATE_MISMATCH",
            vehicleSummary: {
              brand: existing.brand,
              model: existing.model,
              year: existing.year,
            },
            error:
              "Bu şase numarası sistemde farklı bir plaka ile kayıtlı. Aracın size ait olduğunu doğrulamak için ruhsat fotoğrafıyla sahiplik talebi oluşturun.",
          },
          { status: 409 }
        );
      }

      const claimedVehicle = await prisma.$transaction(async (tx) => {
        const vehicle = await tx.vehicle.update({
          where: { id: existing.id },
          data: {
            ownerId: user.id,
            plateEncrypted: identifiers.plateEncrypted,
            plateHash: identifiers.plateHash,
            brand: data.brand,
            model: data.model,
            year: data.year,
            fuelType: data.fuelType ?? undefined,
            bodyType,
            currentKm: Math.max(existing.currentKm, data.currentKm),
          },
        });

        if (data.shareHistoryWithPro) {
          const existingConsent = await tx.vehicleConsent.findFirst({
            where: {
              vehicleId: vehicle.id,
              scope: ConsentScope.SERVICE_HISTORY_READ,
            },
            select: { id: true },
          });
          if (existingConsent) {
            await tx.vehicleConsent.update({
              where: { id: existingConsent.id },
              data: {
                grantedByUserId: user.id,
                status: ConsentStatus.ACTIVE,
                revokedAt: null,
                grantedAt: new Date(),
              },
            });
          } else {
            await tx.vehicleConsent.create({
              data: {
                vehicleId: vehicle.id,
                grantedByUserId: user.id,
                scope: ConsentScope.SERVICE_HISTORY_READ,
                status: ConsentStatus.ACTIVE,
              },
            });
          }
        }

        return vehicle;
      });

      await writeAuditLog({
        actorUserId: user.id,
        actorRole: user.role,
        action: "OWNER_CLAIMED_VEHICLE_BY_VIN",
        targetType: "Vehicle",
        targetId: claimedVehicle.id,
        metadata: {
          importedRecordsCount: existing._count.maintenanceRecords,
        },
      });

      return NextResponse.json(
        {
          ok: true,
          claimed: true,
          importedRecordsCount: existing._count.maintenanceRecords,
          vehicle: {
            id: claimedVehicle.id,
            brand: claimedVehicle.brand,
            model: claimedVehicle.model,
            year: claimedVehicle.year,
            bodyType: claimedVehicle.bodyType,
            currentKm: claimedVehicle.currentKm,
          },
        },
        { status: 200 }
      );
    }

    const created = await prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.create({
        data: {
          ownerId: user.id,
          vinEncrypted: identifiers.vinEncrypted,
          vinHash: identifiers.vinHash,
          plateEncrypted: identifiers.plateEncrypted,
          plateHash: identifiers.plateHash,
          brand: data.brand,
          model: data.model,
          year: data.year,
          fuelType: data.fuelType ?? null,
          bodyType,
          currentKm: data.currentKm,
        },
      });

      if (data.shareHistoryWithPro) {
        await tx.vehicleConsent.create({
          data: {
            vehicleId: vehicle.id,
            grantedByUserId: user.id,
            scope: ConsentScope.SERVICE_HISTORY_READ,
            status: ConsentStatus.ACTIVE,
          },
        });
      }

      return vehicle;
    });

    return NextResponse.json(
      {
        ok: true,
        vehicle: {
          id: created.id,
          brand: created.brand,
          model: created.model,
          year: created.year,
          bodyType: created.bodyType,
          currentKm: created.currentKm,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("create vehicle error:", error);
    return NextResponse.json({ error: "Araç eklenemedi." }, { status: 500 });
  }
}
