import { NextResponse } from "next/server";
import {
  ConsentScope,
  ConsentStatus,
  RecallStatus,
  UserRole,
} from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

const recallSchema = z.object({
  maintenanceRecordId: z.string().min(5),
  reason: z.string().trim().min(4, "Geri çağırma sebebi zorunludur.").max(250),
  recommendedDate: z.string().optional().nullable(),
  channel: z.enum(["WHATSAPP", "SMS", "IN_APP"]).default("WHATSAPP"),
});

function currentPeriodMonth(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export async function GET() {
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
    return NextResponse.json({ error: "Servis bulunamadı." }, { status: 404 });
  }

  if (!isServiceProActive(serviceCenter)) {
    return NextResponse.json(
      {
        error: "İzinli geri çağırma modülü yalnızca PRO servisler için aktiftir.",
        isProActive: false,
      },
      { status: 403 }
    );
  }

  const [records, recalls] = await Promise.all([
    prisma.maintenanceRecord.findMany({
      where: { serviceCenterId: serviceCenter.id },
      orderBy: { performedAt: "desc" },
      take: 25,
      select: {
        id: true,
        title: true,
        kmAtService: true,
        performedAt: true,
        vehicle: {
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
            consents: {
              where: {
                serviceCenterId: serviceCenter.id,
                scope: ConsentScope.RECALL_CONTACT,
                status: ConsentStatus.ACTIVE,
              },
              take: 1,
              select: { id: true },
            },
          },
        },
      },
    }),
    prisma.recallRequest.findMany({
      where: { serviceCenterId: serviceCenter.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        reason: true,
        channel: true,
        status: true,
        recommendedDate: true,
        sentAt: true,
        createdAt: true,
        vehicle: {
          select: {
            brand: true,
            model: true,
            year: true,
          },
        },
      },
    }),
  ]);

  const eligibleRecords = records
    .filter((r) => r.vehicle.consents.length > 0)
    .map((r) => ({
      maintenanceRecordId: r.id,
      title: r.title,
      kmAtService: r.kmAtService,
      performedAt: r.performedAt.toISOString(),
      vehicleLabel: `${r.vehicle.year} ${r.vehicle.brand} ${r.vehicle.model}`,
    }));

  return NextResponse.json({
    isProActive: true,
    eligibleRecords,
    recalls: recalls.map((rc) => ({
      id: rc.id,
      reason: rc.reason,
      channel: rc.channel,
      status: rc.status,
      recommendedDate: rc.recommendedDate?.toISOString() ?? null,
      sentAt: rc.sentAt?.toISOString() ?? null,
      vehicleLabel: `${rc.vehicle.year} ${rc.vehicle.brand} ${rc.vehicle.model}`,
    })),
  });
}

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
    return NextResponse.json({ error: "Servis bulunamadı." }, { status: 404 });
  }

  if (!isServiceProActive(serviceCenter)) {
    return NextResponse.json(
      {
        error:
          "İzinli geri çağırma bildirimi göndermek için aktif PRO paketi gereklidir.",
      },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = recallSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz geri çağırma isteği." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const record = await prisma.maintenanceRecord.findFirst({
    where: {
      id: data.maintenanceRecordId,
      serviceCenterId: serviceCenter.id,
    },
    select: {
      id: true,
      title: true,
      vehicle: {
        select: {
          id: true,
          brand: true,
          model: true,
          year: true,
        },
      },
    },
  });

  if (!record) {
    return NextResponse.json(
      { error: "Bu servise ait geçmiş işlem kaydı bulunamadı." },
      { status: 404 }
    );
  }

  const consent = await prisma.vehicleConsent.findFirst({
    where: {
      vehicleId: record.vehicle.id,
      serviceCenterId: serviceCenter.id,
      scope: ConsentScope.RECALL_CONTACT,
      status: ConsentStatus.ACTIVE,
    },
    select: { id: true },
  });

  if (!consent) {
    return NextResponse.json(
      {
        error:
          "Araç sahibinin geri çağırma / hatırlatma izni (RECALL_CONTACT) aktif değil.",
      },
      { status: 403 }
    );
  }

  const now = new Date();
  const parsedDate = data.recommendedDate ? new Date(data.recommendedDate) : null;
  const validRecommendedDate =
    parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;

  const recall = await prisma.$transaction(async (tx) => {
    const created = await tx.recallRequest.create({
      data: {
        serviceCenterId: serviceCenter.id,
        vehicleId: record.vehicle.id,
        consentId: consent.id,
        maintenanceRecordId: record.id,
        reason: data.reason,
        recommendedDate: validRecommendedDate,
        status: RecallStatus.SENT,
        channel: data.channel,
        sentAt: now,
      },
    });

    await tx.serviceAnalytics.upsert({
      where: {
        serviceCenterId_periodMonth: {
          serviceCenterId: serviceCenter.id,
          periodMonth: currentPeriodMonth(),
        },
      },
      update: {
        completedRecallsCount: { increment: 1 },
      },
      create: {
        serviceCenterId: serviceCenter.id,
        periodMonth: currentPeriodMonth(),
        totalWorkOrders: 0,
        verifiedRecordsCount: 0,
        completedRecallsCount: 1,
      },
    });

    return created;
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "RECALL_REQUEST_SENT",
    targetType: "RecallRequest",
    targetId: recall.id,
    metadata: {
      serviceCenterId: serviceCenter.id,
      maintenanceRecordId: record.id,
      channel: data.channel,
      reason: data.reason,
    },
  });

  // Zero-Knowledge WhatsApp template (starts with service name, NO VIN/plate/phone)
  const messageText = [
    `${serviceCenter.name} — İzinli Bakım / Geri Çağırma Bildirimi`,
    `Araç: ${record.vehicle.year} ${record.vehicle.brand} ${record.vehicle.model}`,
    `Referans İşlem: ${record.title}`,
    `Sebep: ${data.reason}`,
    validRecommendedDate
      ? `Önerilen Tarih: ${validRecommendedDate.toLocaleDateString("tr-TR")}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  return NextResponse.json(
    {
      ok: true,
      recall: {
        id: recall.id,
        reason: recall.reason,
        channel: recall.channel,
        status: recall.status,
        sentAt: recall.sentAt?.toISOString() ?? now.toISOString(),
        vehicleLabel: `${record.vehicle.year} ${record.vehicle.brand} ${record.vehicle.model}`,
      },
      whatsappUrl: `https://wa.me/?text=${encodeURIComponent(messageText)}`,
      messageText,
    },
    { status: 201 }
  );
}
