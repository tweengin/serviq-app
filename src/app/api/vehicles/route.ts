import { NextResponse } from "next/server";
import {
  ConsentScope,
  ConsentStatus,
  PlateChangeStatus,
  UserRole,
  VehicleBodyType,
} from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import {
  decryptSensitive,
  maskVinForOwner,
  normalizeVin,
  prepareVehicleIdentifiers,
} from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { inferBodyType } from "@/lib/vehicle-catalog";

const createVehicleSchema = z.object({
  vin: z
    .string()
    .transform((v) => normalizeVin(v))
    .refine((v) => v.length === 17, "Şase (VIN) 17 karakter olmalıdır."),
  plate: z
    .string()
    .trim()
    .min(5, "Geçerli bir plaka giriniz.")
    .max(12, "Geçersiz plaka formatı."),
  brand: z.string().trim().min(2, "Marka zorunludur.").max(40),
  model: z.string().trim().min(1, "Model zorunludur.").max(50),
  year: z.coerce
    .number()
    .int()
    .min(1980, "Geçerli bir model yılı giriniz.")
    .max(2028, "Geçerli bir model yılı giriniz."),
  currentKm: z.coerce.number().int().min(0).max(2000000),
  bodyType: z.enum(["HATCHBACK", "SEDAN", "SUV", "COMMERCIAL"]).optional(),
  shareHistoryWithPro: z.boolean().optional().default(true),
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

    const duplicate = await prisma.vehicle.findUnique({
      where: { vinHash: identifiers.vinHash },
      select: { id: true },
    });

    if (duplicate) {
      return NextResponse.json(
        { error: "Bu şase (VIN) numarasıyla kayıtlı bir araç zaten mevcut." },
        { status: 409 }
      );
    }

    const bodyType = (data.bodyType ??
      inferBodyType(data.brand, data.model, "SEDAN")) as VehicleBodyType;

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
