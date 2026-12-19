import { NextResponse } from "next/server";
import { RecordSource, UserRole } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { computeEvidenceExpiresAt } from "@/lib/legal-consent";
import { prisma } from "@/lib/prisma";

const ownerDeclarationSchema = z.object({
  vehicleId: z.string().min(5),
  categoryId: z.string().optional().nullable(),
  title: z.string().trim().min(2, "İşlem başlığı zorunludur.").max(120),
  serviceCenterId: z.string().trim().max(80).optional().nullable(),
  externalPlaceId: z.string().trim().max(160).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  partsSummary: z.string().trim().max(250).optional().nullable(),
  kmAtService: z.coerce.number().int().min(0).max(2000000),
  odometerPhotoUrl: z
    .string()
    .trim()
    .min(1, "Araç sahibi beyanında km kadranı fotoğrafı zorunludur."),
  invoicePhotoUrl: z
    .string()
    .trim()
    .min(1, "Araç sahibi beyanında fatura/işlem fotoğrafı zorunludur."),
  performedAt: z.string().optional().nullable(),
  confirmKmWarning: z.boolean().optional().default(false),
});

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
    const parsed = ownerDeclarationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz beyan verisi." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: data.vehicleId },
      select: { id: true, ownerId: true, currentKm: true },
    });

    if (!vehicle) {
      return NextResponse.json({ error: "Araç bulunamadı." }, { status: 404 });
    }
    if (
      vehicle.ownerId !== user.id &&
      user.role !== UserRole.PLATFORM_ADMIN
    ) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
    }

    const highestVerified = await prisma.maintenanceRecord.findFirst({
      where: {
        vehicleId: vehicle.id,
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
          )} km), önceki doğrulanmış servis kaydından (${previousMaxKm.toLocaleString(
            "tr-TR"
          )} km) düşük. KM uyarısı ile kaydetmek için onaylayın.`,
        },
        { status: 409 }
      );
    }

    const performedAtDate = data.performedAt
      ? new Date(data.performedAt)
      : new Date();
    const validPerformedAt = !Number.isNaN(performedAtDate.getTime())
      ? performedAtDate
      : new Date();

    const validServiceCenter = data.serviceCenterId
      ? await prisma.serviceCenter.findUnique({
          where: { id: data.serviceCenterId },
          select: { id: true },
        })
      : null;

    const evidenceExpiresAt = computeEvidenceExpiresAt(validPerformedAt);

    const created = await prisma.$transaction(async (tx) => {
      const rec = await tx.maintenanceRecord.create({
        data: {
          vehicleId: vehicle.id,
          categoryId: data.categoryId || null,
          serviceCenterId: validServiceCenter?.id ?? null,
          externalPlaceId: data.externalPlaceId || null,
          source: RecordSource.OWNER_DECLARATION,
          title: data.title,
          description: data.description || null,
          partsSummary: data.partsSummary || null,
          kmAtService: data.kmAtService,
          odometerPhotoUrl: data.odometerPhotoUrl,
          invoicePhotoUrl: data.invoicePhotoUrl,
          kmWarning: isLowerKm,
          evidenceExpiresAt,
          performedAt: validPerformedAt,
        },
      });

      for (const [kind, url] of [
        ["odometer", data.odometerPhotoUrl],
        ["invoice", data.invoicePhotoUrl],
      ] as const) {
        const match = new RegExp(`^/api/uploads/${kind}/([^/?#]+)$`).exec(url);
        if (match?.[1]) {
          await tx.evidenceFile.updateMany({
            where: { kind, filename: match[1] },
            data: { expiresAt: evidenceExpiresAt },
          });
        }
      }

      if (data.kmAtService > vehicle.currentKm) {
        await tx.vehicle.update({
          where: { id: vehicle.id },
          data: { currentKm: data.kmAtService },
        });
      }

      return rec;
    });

    return NextResponse.json(
      {
        ok: true,
        recordId: created.id,
        kmWarning: isLowerKm,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("owner declaration error:", error);
    return NextResponse.json(
      { error: "Beyan kaydı oluşturulamadı." },
      { status: 500 }
    );
  }
}
