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
import { normalizeTrPhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";
import type { MaintenanceReminderCandidate } from "@/lib/maintenance-reminder";

const reminderSchema = z.object({
  maintenanceRecordId: z.string().min(5),
  messageText: z
    .string()
    .trim()
    .min(10, "Hatırlatma mesajı en az 10 karakter olmalıdır.")
    .max(1000, "Mesaj en fazla 1000 karakter olabilir."),
  recommendedDate: z.string().optional().nullable(),
  intervalMonths: z.coerce.number().int().min(1).max(60).default(12),
  intervalKm: z.coerce.number().int().min(1000).max(100000).default(15000),
  reason: z.string().trim().max(250).optional(),
  channel: z.enum(["WHATSAPP"]).default("WHATSAPP"),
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
        error: "Bakım hatırlatma modülü yalnızca PRO servisler için aktiftir.",
        isProActive: false,
      },
      { status: 403 }
    );
  }

  const [records, reminders] = await Promise.all([
    prisma.maintenanceRecord.findMany({
      where: { serviceCenterId: serviceCenter.id },
      orderBy: [{ performedAt: "desc" }, { kmAtService: "desc" }],
      take: 200,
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
            owner: { select: { phone: true } },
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

  const byVehicle = new Map<string, typeof records>();
  for (const r of records) {
    if (r.vehicle.consents.length === 0) continue;
    const list = byVehicle.get(r.vehicle.id);
    if (list) {
      list.push(r);
    } else {
      byVehicle.set(r.vehicle.id, [r]);
    }
  }

  const eligibleRecords: MaintenanceReminderCandidate[] = [];
  for (const list of byVehicle.values()) {
    const latest = list[0];
    const previous = list[1] ?? null;
    eligibleRecords.push({
      maintenanceRecordId: latest.id,
      vehicleId: latest.vehicle.id,
      vehicleLabel: `${latest.vehicle.year} ${latest.vehicle.brand} ${latest.vehicle.model}`,
      title: latest.title,
      kmAtService: latest.kmAtService,
      performedAt: latest.performedAt.toISOString(),
      previousKm: previous ? previous.kmAtService : null,
      previousPerformedAt: previous ? previous.performedAt.toISOString() : null,
      recordCount: list.length,
      hasCustomerPhone: Boolean(normalizeTrPhone(latest.vehicle.owner?.phone ?? "")),
    });
  }

  return NextResponse.json({
    isProActive: true,
    eligibleRecords,
    reminders: reminders.map((rc) => ({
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
          "Bakım hatırlatma göndermek için aktif PRO paketi gereklidir.",
      },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = reminderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Geçersiz bakım hatırlatma isteği.",
      },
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
      kmAtService: true,
      vehicle: {
        select: {
          id: true,
          brand: true,
          model: true,
          year: true,
          owner: { select: { phone: true } },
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
        error: "Araç sahibinin periyodik bakım hatırlatma izni aktif değil.",
      },
      { status: 403 }
    );
  }

  const now = new Date();
  const parsedDate = data.recommendedDate ? new Date(data.recommendedDate) : null;
  const validRecommendedDate =
    parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null;

  const summaryReason =
    data.reason && data.reason.length >= 4
      ? data.reason
      : `Periyodik Bakım Hatırlatma (${data.intervalMonths} ay / ${data.intervalKm.toLocaleString("tr-TR")} km)`;

  const reminder = await prisma.$transaction(async (tx) => {
    const created = await tx.recallRequest.create({
      data: {
        serviceCenterId: serviceCenter.id,
        vehicleId: record.vehicle.id,
        consentId: consent.id,
        maintenanceRecordId: record.id,
        reason: summaryReason,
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
    action: "MAINTENANCE_REMINDER_SENT",
    targetType: "RecallRequest",
    targetId: reminder.id,
    metadata: {
      serviceCenterId: serviceCenter.id,
      maintenanceRecordId: record.id,
      channel: data.channel,
      intervalMonths: data.intervalMonths,
      intervalKm: data.intervalKm,
      recommendedDate: validRecommendedDate?.toISOString() ?? null,
    },
  });

  // Zero-Knowledge: Phone is resolved server-side only to build wa.me link and is never returned in JSON
  const canonicalPhone = normalizeTrPhone(record.vehicle.owner?.phone ?? "");
  const waNumber = canonicalPhone ? canonicalPhone.slice(1) : "";
  const fullMessage = `${serviceCenter.name}\n${data.messageText}`;
  const whatsappUrl = waNumber
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(fullMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(fullMessage)}`;

  return NextResponse.json(
    {
      ok: true,
      hasDirectPhone: Boolean(waNumber),
      whatsappUrl,
      reminder: {
        id: reminder.id,
        reason: reminder.reason,
        channel: reminder.channel,
        status: reminder.status,
        recommendedDate: reminder.recommendedDate?.toISOString() ?? null,
        sentAt: reminder.sentAt?.toISOString() ?? now.toISOString(),
        vehicleLabel: `${record.vehicle.year} ${record.vehicle.brand} ${record.vehicle.model}`,
      },
    },
    { status: 201 }
  );
}
