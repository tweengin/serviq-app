import { NextResponse } from "next/server";
import { UserRole, VehicleBodyType, WorkOrderStatus } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prepareVehicleIdentifiers } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { inferBodyType } from "@/lib/vehicle-catalog";
import { TR_PLATE_REGEX, VIN_ISO_REGEX } from "@/lib/vehicle-validation";
import {
  buildZeroKnowledgeSessionView,
  expireStaleWorkOrders,
  WORK_ORDER_TTL_HOURS,
} from "@/lib/work-order-access";

const onboardVehicleSchema = z.object({
  vin: z
    .string()
    .transform((v) => v.trim().toUpperCase().replace(/[\s-]+/g, ""))
    .refine(
      (v) => VIN_ISO_REGEX.test(v),
      "Geçerli bir 17 haneli Şase No (VIN) giriniz (I, O, Q harfleri kullanılmaz)."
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
  fuelType: z.enum(["BENZIN", "DIZEL", "LPG", "HIBRIT", "ELEKTRIK"]),
  bodyType: z.enum(["SEDAN", "HATCHBACK", "SUV", "COMMERCIAL"]),
  currentKm: z.coerce.number().int().min(0).max(2000000).optional().default(0),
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
    const parsed = onboardVehicleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Araç bilgileri geçersiz." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const identifiers = prepareVehicleIdentifiers(data.vin, data.plate);
    const resolvedBodyType = (data.bodyType ??
      inferBodyType(data.brand, data.model, "SEDAN")) as VehicleBodyType;

    await expireStaleWorkOrders(serviceCenter.id);

    const existingVehicle = await prisma.vehicle.findUnique({
      where: { vinHash: identifiers.vinHash },
      select: { id: true },
    });

    if (existingVehicle) {
      const existingSession = await prisma.workOrderSession.findFirst({
        where: {
          vehicleId: existingVehicle.id,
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
              vehicleId: existingVehicle.id,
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
        newlyOnboarded: false,
        session: sessionView,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.create({
        data: {
          ownerId: null,
          vinEncrypted: identifiers.vinEncrypted,
          vinHash: identifiers.vinHash,
          plateEncrypted: identifiers.plateEncrypted,
          plateHash: identifiers.plateHash,
          brand: data.brand,
          model: data.model,
          year: data.year,
          fuelType: data.fuelType,
          bodyType: resolvedBodyType,
          currentKm: data.currentKm,
        },
        select: { id: true },
      });

      const workOrder = await tx.workOrderSession.create({
        data: {
          vehicleId: vehicle.id,
          serviceCenterId: serviceCenter.id,
          status: WorkOrderStatus.ACTIVE,
          expiresAt: new Date(
            Date.now() + WORK_ORDER_TTL_HOURS * 60 * 60 * 1000
          ),
        },
        select: { id: true },
      });

      return { vehicleId: vehicle.id, sessionId: workOrder.id };
    });

    // Zero-Knowledge: log metadata ONLY with non-sensitive model/year/fuel
    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "SERVICE_ONBOARDED_UNCLAIMED_VEHICLE",
      targetType: "Vehicle",
      targetId: result.vehicleId,
      metadata: {
        serviceCenterId: serviceCenter.id,
        brand: data.brand,
        model: data.model,
        year: data.year,
        fuelType: data.fuelType,
      },
    });

    const sessionView = await buildZeroKnowledgeSessionView(
      result.sessionId,
      serviceCenter
    );

    return NextResponse.json(
      {
        ok: true,
        newlyOnboarded: true,
        session: sessionView,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("onboard work order error:", error);
    return NextResponse.json(
      { error: "Araç sisteme eklenip iş emri açılamadı." },
      { status: 500 }
    );
  }
}
