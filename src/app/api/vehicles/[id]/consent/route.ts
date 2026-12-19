import { NextResponse } from "next/server";
import {
  ConsentScope,
  ConsentStatus,
  LegalConsentType,
  UserRole,
} from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { extractRequestMeta, recordLegalConsent } from "@/lib/legal-consent";
import { prisma } from "@/lib/prisma";

const consentSchema = z.object({
  enabled: z.boolean(),
  scope: z
    .enum(["SERVICE_HISTORY_READ", "RECALL_CONTACT", "MARKETING_OPT_IN"])
    .optional()
    .default("SERVICE_HISTORY_READ"),
});

const SCOPE_TO_LEGAL_TYPE: Record<
  "SERVICE_HISTORY_READ" | "RECALL_CONTACT" | "MARKETING_OPT_IN",
  LegalConsentType
> = {
  SERVICE_HISTORY_READ: LegalConsentType.POOL_SHARING,
  RECALL_CONTACT: LegalConsentType.RECALL_CONTACT,
  MARKETING_OPT_IN: LegalConsentType.MARKETING_OPT_IN,
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { id: vehicleId } = await context.params;
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    select: { id: true, ownerId: true },
  });

  if (!vehicle) {
    return NextResponse.json({ error: "Araç bulunamadı." }, { status: 404 });
  }
  if (!vehicle.ownerId) {
    return NextResponse.json(
      { error: "Araç henüz bir kullanıcı hesabına bağlı değil." },
      { status: 400 }
    );
  }
  const vehicleOwnerId = vehicle.ownerId;
  if (vehicleOwnerId !== user.id && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = consentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçersiz izin isteği." }, { status: 400 });
  }

  const targetScope = ConsentScope[parsed.data.scope];
  const reqMeta = extractRequestMeta(request);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const existing = await tx.vehicleConsent.findFirst({
      where: {
        vehicleId: vehicle.id,
        scope: targetScope,
      },
      orderBy: { grantedAt: "desc" },
    });

    const nextStatus = parsed.data.enabled
      ? ConsentStatus.ACTIVE
      : ConsentStatus.REVOKED;

    if (existing) {
      await tx.vehicleConsent.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          revokedAt: parsed.data.enabled ? null : now,
          grantedAt: parsed.data.enabled ? now : existing.grantedAt,
        },
      });
    } else if (parsed.data.enabled) {
      await tx.vehicleConsent.create({
        data: {
          vehicleId: vehicle.id,
          grantedByUserId: vehicleOwnerId,
          scope: targetScope,
          status: ConsentStatus.ACTIVE,
        },
      });
    }

    await recordLegalConsent(tx, {
      userId: user.id,
      consentType: SCOPE_TO_LEGAL_TYPE[parsed.data.scope],
      granted: parsed.data.enabled,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return NextResponse.json({
    ok: true,
    scope: parsed.data.scope,
    enabled: parsed.data.enabled,
  });
}
