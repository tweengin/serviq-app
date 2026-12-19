import "server-only";
import { LegalConsentType, Prisma, PrismaClient } from "@prisma/client";
import { LEGAL_CONFIG } from "@/config/legal";

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

export function extractRequestMeta(request: Request): RequestMeta {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ipAddress =
    forwarded?.split(",")[0]?.trim().slice(0, 128) ||
    realIp?.trim().slice(0, 128) ||
    null;

  const userAgent = request.headers.get("user-agent")?.trim().slice(0, 400) || null;
  return { ipAddress, userAgent };
}

export function computeEvidenceExpiresAt(baseDate: Date = new Date()): Date {
  const d = new Date(baseDate.getTime());
  d.setFullYear(d.getFullYear() + LEGAL_CONFIG.evidenceRetentionYears);
  return d;
}

export async function recordLegalConsent(
  db: DbClient,
  params: {
    userId: string;
    consentType: LegalConsentType;
    granted: boolean;
    ipAddress?: string | null;
    userAgent?: string | null;
    documentVersion?: string;
  }
) {
  const now = new Date();
  const docVersion = params.documentVersion ?? LEGAL_CONFIG.documentVersion;

  // Never delete previous rows: mark active granted rows as revoked when withdrawing consent
  if (!params.granted) {
    await db.legalConsentLog.updateMany({
      where: {
        userId: params.userId,
        consentType: params.consentType,
        granted: true,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  }

  return db.legalConsentLog.create({
    data: {
      userId: params.userId,
      consentType: params.consentType,
      documentVersion: docVersion,
      granted: params.granted,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      createdAt: now,
      revokedAt: params.granted ? null : now,
    },
  });
}

export async function recordLegalConsentsBatch(
  db: DbClient,
  params: {
    userId: string;
    entries: Array<{ consentType: LegalConsentType; granted: boolean }>;
    ipAddress?: string | null;
    userAgent?: string | null;
    documentVersion?: string;
  }
) {
  for (const entry of params.entries) {
    await recordLegalConsent(db, {
      userId: params.userId,
      consentType: entry.consentType,
      granted: entry.granted,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      documentVersion: params.documentVersion,
    });
  }
}
