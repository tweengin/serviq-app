import { NextResponse } from "next/server";
import {
  ConsentScope,
  ConsentStatus,
  LegalConsentType,
  UserRole,
} from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser, hashSessionToken } from "@/lib/auth";
import {
  extractRequestMeta,
  recordLegalConsentsBatch,
} from "@/lib/legal-consent";
import { prisma } from "@/lib/prisma";

const consentDecisionSchema = z.object({
  shareHistory: z.boolean(),
  recallContact: z.boolean(),
  marketingOptIn: z.boolean().optional().default(false),
});

async function loadApprovalRecord(token: string) {
  if (!token || token.length < 16) return null;
  const approvalTokenHash = hashSessionToken(token);

  const record = await prisma.maintenanceRecord.findFirst({
    where: {
      approvalTokenHash,
      approvalExpiresAt: { gt: new Date() },
    },
    include: {
      serviceCenter: {
        select: { id: true, name: true, city: true, district: true },
      },
      vehicle: {
        select: {
          id: true,
          ownerId: true,
          brand: true,
          model: true,
          year: true,
          consents: {
            where: {
              scope: {
                in: [
                  ConsentScope.SERVICE_HISTORY_READ,
                  ConsentScope.RECALL_CONTACT,
                  ConsentScope.MARKETING_OPT_IN,
                ],
              },
            },
            orderBy: { grantedAt: "desc" },
          },
        },
      },
    },
  });

  return record;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const record = await loadApprovalRecord(token);

  if (!record || !record.serviceCenter) {
    return NextResponse.json(
      { error: "Onay bağlantısı geçersiz veya süresi dolmuş." },
      { status: 404 }
    );
  }

  const historyConsent = record.vehicle.consents.find(
    (c) => c.scope === ConsentScope.SERVICE_HISTORY_READ
  );
  const recallConsent = record.vehicle.consents.find(
    (c) =>
      c.scope === ConsentScope.RECALL_CONTACT &&
      c.serviceCenterId === record.serviceCenterId
  );
  const marketingConsent = record.vehicle.consents.find(
    (c) =>
      c.scope === ConsentScope.MARKETING_OPT_IN &&
      c.serviceCenterId === record.serviceCenterId
  );

  const currentUser = await getCurrentUser();
  const isClaimed = record.vehicle.ownerId !== null;
  const canManageConsents = isClaimed
    ? Boolean(
        currentUser &&
          (currentUser.id === record.vehicle.ownerId ||
            currentUser.role === UserRole.PLATFORM_ADMIN)
      )
    : Boolean(currentUser && currentUser.role !== UserRole.SERVICE_ADMIN);

  // Zero-Knowledge: Never expose VIN, plate, owner phone, or unauthenticated media links
  return NextResponse.json({
    approval: {
      serviceName: record.serviceCenter.name,
      serviceLocation: `${record.serviceCenter.district}, ${record.serviceCenter.city}`,
      vehicleBrand: record.vehicle.brand,
      vehicleModel: record.vehicle.model,
      vehicleYear: record.vehicle.year,
      title: record.title,
      description: record.description,
      partsSummary: record.partsSummary,
      kmAtService: record.kmAtService,
      kmWarning: record.kmWarning,
      odometerPhotoUrl: canManageConsents ? record.odometerPhotoUrl : null,
      performedAt: record.performedAt.toISOString(),
      nextServiceKm: record.nextServiceKm,
      isUnclaimed: !isClaimed,
      canManageConsents,
      shareHistoryConsent: historyConsent?.status === ConsentStatus.ACTIVE,
      recallContactConsent: recallConsent?.status === ConsentStatus.ACTIVE,
      marketingOptInConsent: marketingConsent?.status === ConsentStatus.ACTIVE,
    },
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const record = await loadApprovalRecord(token);

  if (!record || !record.serviceCenter) {
    return NextResponse.json(
      { error: "Onay bağlantısı geçersiz veya süresi dolmuş." },
      { status: 404 }
    );
  }

  const currentUser = await getCurrentUser();
  const isClaimed = record.vehicle.ownerId !== null;

  if (isClaimed) {
    // STRICT OWNERSHIP LOCK: When vehicle already has an owner, ONLY that owner (or PLATFORM_ADMIN) may alter consents.
    if (
      !currentUser ||
      (currentUser.id !== record.vehicle.ownerId &&
        currentUser.role !== UserRole.PLATFORM_ADMIN)
    ) {
      return NextResponse.json(
        {
          code: "OWNER_AUTH_REQUIRED",
          error:
            "Bu aracın izin tercihlerini yalnızca aracın sahibi olarak giriş yaptığınızda değiştirebilirsiniz.",
        },
        { status: 403 }
      );
    }
  } else {
    if (!currentUser) {
      return NextResponse.json(
        {
          code: "CLAIM_ACCOUNT_REQUIRED",
          error:
            "Bu araç henüz bir kullanıcıya bağlı değil. Onaylamak ve aracı hesabınıza bağlamak için ücretsiz giriş yapın veya üye olun.",
        },
        { status: 401 }
      );
    }
    if (currentUser.role === UserRole.SERVICE_ADMIN) {
      return NextResponse.json(
        {
          error:
            "Servis hesapları müşteri aracını sahiplenemez; lütfen araç sahibi hesabıyla giriş yapın.",
        },
        { status: 403 }
      );
    }
  }

  const effectiveOwnerId = record.vehicle.ownerId ?? currentUser.id;

  const body = await request.json();
  const parsed = consentDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz izin tercihi." },
      { status: 400 }
    );
  }

  const { shareHistory, recallContact, marketingOptIn } = parsed.data;
  const now = new Date();
  const wasUnclaimed = record.vehicle.ownerId === null;
  const reqMeta = extractRequestMeta(request);

  await prisma.$transaction(async (tx) => {
    if (wasUnclaimed && currentUser) {
      await tx.vehicle.updateMany({
        where: { id: record.vehicle.id, ownerId: null },
        data: { ownerId: currentUser.id },
      });
    }

    const existingHistory = await tx.vehicleConsent.findFirst({
      where: {
        vehicleId: record.vehicle.id,
        scope: ConsentScope.SERVICE_HISTORY_READ,
      },
      orderBy: { grantedAt: "desc" },
    });

    if (existingHistory) {
      await tx.vehicleConsent.update({
        where: { id: existingHistory.id },
        data: {
          status: shareHistory ? ConsentStatus.ACTIVE : ConsentStatus.REVOKED,
          grantedAt: shareHistory ? now : existingHistory.grantedAt,
          revokedAt: shareHistory ? null : now,
        },
      });
    } else if (shareHistory) {
      await tx.vehicleConsent.create({
        data: {
          vehicleId: record.vehicle.id,
          grantedByUserId: effectiveOwnerId,
          scope: ConsentScope.SERVICE_HISTORY_READ,
          status: ConsentStatus.ACTIVE,
        },
      });
    }

    const existingRecall = await tx.vehicleConsent.findFirst({
      where: {
        vehicleId: record.vehicle.id,
        serviceCenterId: record.serviceCenterId,
        scope: ConsentScope.RECALL_CONTACT,
      },
      orderBy: { grantedAt: "desc" },
    });

    if (existingRecall) {
      await tx.vehicleConsent.update({
        where: { id: existingRecall.id },
        data: {
          status: recallContact ? ConsentStatus.ACTIVE : ConsentStatus.REVOKED,
          grantedAt: recallContact ? now : existingRecall.grantedAt,
          revokedAt: recallContact ? null : now,
        },
      });
    } else if (recallContact) {
      await tx.vehicleConsent.create({
        data: {
          vehicleId: record.vehicle.id,
          grantedByUserId: effectiveOwnerId,
          serviceCenterId: record.serviceCenterId,
          scope: ConsentScope.RECALL_CONTACT,
          status: ConsentStatus.ACTIVE,
        },
      });
    }

    const existingMarketing = await tx.vehicleConsent.findFirst({
      where: {
        vehicleId: record.vehicle.id,
        serviceCenterId: record.serviceCenterId,
        scope: ConsentScope.MARKETING_OPT_IN,
      },
      orderBy: { grantedAt: "desc" },
    });

    if (existingMarketing) {
      await tx.vehicleConsent.update({
        where: { id: existingMarketing.id },
        data: {
          status: marketingOptIn ? ConsentStatus.ACTIVE : ConsentStatus.REVOKED,
          grantedAt: marketingOptIn ? now : existingMarketing.grantedAt,
          revokedAt: marketingOptIn ? null : now,
        },
      });
    } else if (marketingOptIn) {
      await tx.vehicleConsent.create({
        data: {
          vehicleId: record.vehicle.id,
          grantedByUserId: effectiveOwnerId,
          serviceCenterId: record.serviceCenterId,
          scope: ConsentScope.MARKETING_OPT_IN,
          status: ConsentStatus.ACTIVE,
        },
      });
    }

    await recordLegalConsentsBatch(tx, {
      userId: effectiveOwnerId,
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
      entries: [
        { consentType: LegalConsentType.POOL_SHARING, granted: shareHistory },
        { consentType: LegalConsentType.RECALL_CONTACT, granted: recallContact },
        { consentType: LegalConsentType.MARKETING_OPT_IN, granted: marketingOptIn },
      ],
    });
  });

  if (wasUnclaimed && currentUser) {
    await writeAuditLog({
      actorUserId: currentUser.id,
      actorRole: currentUser.role,
      action: "VEHICLE_CLAIMED_VIA_APPROVAL_TOKEN",
      targetType: "Vehicle",
      targetId: record.vehicle.id,
      metadata: { maintenanceRecordId: record.id },
    });
  }

  return NextResponse.json({
    ok: true,
    claimed: wasUnclaimed,
    shareHistory,
    recallContact,
    marketingOptIn,
  });
}
