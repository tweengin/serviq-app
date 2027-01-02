import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { RecordSource, UserRole, WorkOrderStatus } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser, hashSessionToken } from "@/lib/auth";
import { computeEvidenceExpiresAt } from "@/lib/legal-consent";
import {
  formatTrMobileInput,
  isValidTrMobilePhone,
  toWhatsAppTrNumber,
} from "@/lib/format-validation";
import { formatCategoryGroupsForWhatsApp } from "@/lib/maintenance-categories";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

const categoryGroupSchema = z.object({
  categoryId: z.string().min(1),
  categorySlug: z.string().min(1),
  categoryName: z.string().min(1),
  items: z.array(z.string().trim().min(1)).default([]),
  faultNote: z.string().trim().max(1000).optional().nullable(),
});

const serviceMaintenanceSchema = z.object({
  workOrderSessionId: z.string().min(5),
  categoryId: z.string().optional().nullable(),
  categoryGroups: z.array(categoryGroupSchema).optional().default([]),
  title: z.string().trim().min(2, "İşlem başlığı zorunludur.").max(300),
  description: z.string().trim().max(1000).optional().nullable(),
  partsSummary: z.string().trim().max(500).optional().nullable(),
  kmAtService: z.coerce.number().int().min(0).max(2000000),
  odometerPhotoUrl: z
    .string()
    .trim()
    .min(1, "Servis bakım kaydında km kadranı fotoğrafı zorunludur."),
  nextServiceKm: z.coerce.number().int().min(0).max(2000000).optional().nullable(),
  nextServiceDate: z.string().optional().nullable(),
  customerPhone: z.string().trim().optional().nullable(),
  technicianId: z.string().trim().optional().nullable(),
  confirmKmWarning: z.boolean().optional().default(false),
});

function currentPeriodMonth(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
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
    return NextResponse.json(
      { error: "Servis işletmesi bulunamadı." },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const parsed = serviceMaintenanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz bakım verisi." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (
      data.nextServiceKm !== null &&
      data.nextServiceKm !== undefined &&
      data.nextServiceKm <= data.kmAtService
    ) {
      return NextResponse.json(
        {
          code: "INVALID_NEXT_SERVICE_KM",
          error:
            "Sonraki bakım kilometresi, mevcut işlem kilometresinden büyük olmalıdır.",
        },
        { status: 400 }
      );
    }

    const rawCustomerPhone = data.customerPhone?.trim() || "";
    if (rawCustomerPhone && !isValidTrMobilePhone(rawCustomerPhone)) {
      return NextResponse.json(
        {
          error:
            "Müşteri WhatsApp numarası 05 ile başlayan 11 hane olmalıdır (örn. 0532 123 45 67).",
        },
        { status: 400 }
      );
    }
    const waPhone = rawCustomerPhone ? toWhatsAppTrNumber(rawCustomerPhone) : null;
    const formattedCustomerPhone = rawCustomerPhone
      ? formatTrMobileInput(rawCustomerPhone)
      : null;

    const session = await prisma.workOrderSession.findFirst({
      where: {
        id: data.workOrderSessionId,
        serviceCenterId: serviceCenter.id,
        status: WorkOrderStatus.ACTIVE,
        expiresAt: { gt: new Date() },
      },
      include: {
        vehicle: {
          select: {
            id: true,
            brand: true,
            model: true,
            currentKm: true,
          },
        },
      },
    });

    if (!session) {
      return NextResponse.json(
        { error: "Aktif ve geçerli bir iş emri oturumu bulunamadı." },
        { status: 404 }
      );
    }

    // Check previous highest SERVICE_VERIFIED km
    const highestVerified = await prisma.maintenanceRecord.findFirst({
      where: {
        vehicleId: session.vehicle.id,
        source: RecordSource.SERVICE_VERIFIED,
      },
      orderBy: { kmAtService: "desc" },
      select: { kmAtService: true },
    });

    const previousMaxKm = highestVerified?.kmAtService ?? 0;
    const isLowerKm = previousMaxKm > 0 && data.kmAtService < previousMaxKm;

    if (isLowerKm && !data.confirmKmWarning) {
      return NextResponse.json(
        {
          code: "KM_LOWER_THAN_PREVIOUS",
          previousMaxKm,
          error: `Girilen kilometre (${data.kmAtService.toLocaleString(
            "tr-TR"
          )} km), önceki doğrulanmış kayıttan (${previousMaxKm.toLocaleString(
            "tr-TR"
          )} km) düşük. KM uyarısı ile kaydetmek için onaylayın.`,
        },
        { status: 409 }
      );
    }

    const category = data.categoryId
      ? await prisma.maintenanceCategory.findUnique({
          where: { id: data.categoryId },
          select: { id: true, slug: true },
        })
      : null;

    const isPro = isServiceProActive(serviceCenter);

    let resolvedTechnicianId: string | null = null;
    let resolvedPerformedByName: string = user.fullName;

    if (isPro && data.technicianId) {
      const tech = await prisma.serviceTechnician.findFirst({
        where: {
          id: data.technicianId,
          serviceCenterId: serviceCenter.id,
          isActive: true,
        },
        select: { id: true, fullName: true },
      });
      if (tech) {
        resolvedTechnicianId = tech.id;
        resolvedPerformedByName = tech.fullName;
      }
    }

    const rawApprovalToken = randomBytes(24).toString("hex");
    const approvalTokenHash = hashSessionToken(rawApprovalToken);
    const approvalExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const now = new Date();
    const periodMonth = currentPeriodMonth();
    const parsedNextDate = data.nextServiceDate
      ? new Date(data.nextServiceDate)
      : null;

    const record = await prisma.$transaction(async (tx) => {
      const created = await tx.maintenanceRecord.create({
        data: {
          vehicleId: session.vehicle.id,
          serviceCenterId: serviceCenter.id,
          technicianId: resolvedTechnicianId,
          performedByName: resolvedPerformedByName,
          workOrderSessionId: session.id,
          categoryId: category?.id ?? null,
          source: RecordSource.SERVICE_VERIFIED,
          title: data.title,
          description: data.description || null,
          partsSummary: data.partsSummary || null,
          categoryItemsJson:
            data.categoryGroups.length > 0 ? data.categoryGroups : undefined,
          kmAtService: data.kmAtService,
          odometerPhotoUrl: data.odometerPhotoUrl,
          kmWarning: isLowerKm,
          approvalTokenHash,
          approvalExpiresAt,
          evidenceExpiresAt: computeEvidenceExpiresAt(now),
          nextServiceKm: data.nextServiceKm ?? null,
          nextServiceDate:
            parsedNextDate && !Number.isNaN(parsedNextDate.getTime())
              ? parsedNextDate
              : null,
          performedAt: now,
        },
      });

      const odoMatch = /^\/api\/uploads\/odometer\/([^/?#]+)$/.exec(
        data.odometerPhotoUrl
      );
      if (odoMatch?.[1]) {
        await tx.evidenceFile.updateMany({
          where: { kind: "odometer", filename: odoMatch[1] },
          data: { expiresAt: computeEvidenceExpiresAt(now) },
        });
      }

      if (data.kmAtService > session.vehicle.currentKm) {
        await tx.vehicle.update({
          where: { id: session.vehicle.id },
          data: { currentKm: data.kmAtService },
        });
      }

      // Close temporary WorkOrderSession automatically upon completion
      await tx.workOrderSession.update({
        where: { id: session.id },
        data: {
          status: WorkOrderStatus.COMPLETED,
          closedAt: now,
        },
      });

      // Strictly anonymized analytics log (no VIN, no plate, no vehicleId, no owner PII)
      if (data.categoryGroups.length > 0) {
        await tx.serviceAnalyticsLog.createMany({
          data: data.categoryGroups.map((group) => ({
            serviceCenterId: serviceCenter.id,
            vehicleBrand: session.vehicle.brand,
            vehicleModel: session.vehicle.model,
            categorySlug: group.categorySlug,
            operationTitle:
              group.items.length > 0
                ? `${group.categoryName} — ${group.items.join(", ")}`.slice(0, 300)
                : group.categoryName,
            partsSummary: data.partsSummary || null,
            kmWarning: isLowerKm,
            performedAt: now,
          })),
        });
      } else {
        await tx.serviceAnalyticsLog.create({
          data: {
            serviceCenterId: serviceCenter.id,
            vehicleBrand: session.vehicle.brand,
            vehicleModel: session.vehicle.model,
            categorySlug: category?.slug ?? null,
            operationTitle: data.title,
            partsSummary: data.partsSummary || null,
            kmWarning: isLowerKm,
            performedAt: now,
          },
        });
      }

      await tx.serviceAnalytics.upsert({
        where: {
          serviceCenterId_periodMonth: {
            serviceCenterId: serviceCenter.id,
            periodMonth,
          },
        },
        update: {
          totalWorkOrders: { increment: 1 },
          verifiedRecordsCount: { increment: 1 },
          topCategorySlug: category?.slug ?? undefined,
        },
        create: {
          serviceCenterId: serviceCenter.id,
          periodMonth,
          totalWorkOrders: 1,
          verifiedRecordsCount: 1,
          completedRecallsCount: 0,
          avgVehicleKm: data.kmAtService,
          topCategorySlug: category?.slug ?? null,
        },
      });

      return created;
    });

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
      new URL(request.url).origin;
    const approvalPath = `/onay/${rawApprovalToken}`;
    const approvalUrl = `${origin}${approvalPath}`;

    const validNextDate =
      parsedNextDate && !Number.isNaN(parsedNextDate.getTime())
        ? parsedNextDate
        : null;
    const nextMaintenanceSummary = [
      data.nextServiceKm
        ? `${data.nextServiceKm.toLocaleString("tr-TR")} km`
        : null,
      validNextDate
        ? validNextDate.toLocaleDateString("tr-TR")
        : null,
    ]
      .filter(Boolean)
      .join(" / ");

    const categoryLines =
      data.categoryGroups.length > 0
        ? formatCategoryGroupsForWhatsApp(data.categoryGroups)
        : [];

    // Zero-Knowledge WhatsApp template: starts with service name, contains NO raw VIN/plate
    const messageText = [
      `${serviceCenter.name} — Aracınızın (${session.vehicle.brand} ${session.vehicle.model}) bakım işlemi tamamlandı.`,
      `İşlem: ${data.title}`,
      ...categoryLines,
      data.partsSummary ? `Parçalar: ${data.partsSummary}` : null,
      `Kilometre: ${data.kmAtService.toLocaleString("tr-TR")} km`,
      nextMaintenanceSummary ? `Sonraki Bakım: ${nextMaintenanceSummary}` : null,
      `Dijital onay ve aracınızı hesabınıza bağlamak için: ${approvalUrl}`,
    ]
      .filter(Boolean)
      .join("\n");

    const whatsappShare = {
      approvalPath,
      approvalUrl,
      messageText,
      whatsappUrl: waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(messageText)}`
        : `https://wa.me/?text=${encodeURIComponent(messageText)}`,
      initialCustomerPhone: formattedCustomerPhone,
    };

    return NextResponse.json({
      ok: true,
      recordId: record.id,
      kmWarning: isLowerKm,
      sessionClosed: true,
      isPro,
      whatsappShare,
    });
  } catch (error) {
    console.error("service maintenance error:", error);
    return NextResponse.json(
      { error: "Bakım kaydı oluşturulamadı." },
      { status: 500 }
    );
  }
}
