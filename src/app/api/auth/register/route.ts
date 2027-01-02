import { NextResponse } from "next/server";
import {
  LegalConsentType,
  ProApprovalStatus,
  ServiceTier,
  UserRole,
} from "@prisma/client";
import { z } from "zod";
import {
  createAuthSession,
  getHomePathForRole,
  PRO_TRIAL_DAYS,
} from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { createAndSendEmailVerification } from "@/lib/email-mailer";
import {
  extractRequestMeta,
  recordLegalConsentsBatch,
} from "@/lib/legal-consent";
import { hashPassword, normalizeEmail } from "@/lib/password-core";
import { normalizeTrPhone } from "@/lib/phone";
import {
  EMAIL_STRICT_REGEX,
  isValidTrMobilePhone,
} from "@/lib/format-validation";
import { canonicalizeTrLocation } from "@/data/tr-locations";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";
import { claimVehicleByApprovalToken } from "@/lib/vehicle-claim";

const baseFields = {
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta adresi giriniz.")
    .regex(
      EMAIL_STRICT_REGEX,
      "Geçerli bir e-posta adresi giriniz (örn. ad@alanadi.com)."
    ),
  password: z
    .string()
    .min(6, "Şifre en az 6 karakter olmalıdır.")
    .max(100, "Şifre çok uzun."),
  fullName: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalıdır.")
    .max(80),
  phone: z.string().trim().optional(),
  acceptedTerms: z
    .boolean()
    .refine((v) => v === true, {
      message: "Devam etmek için yasal onay kutusunu işaretlemelisiniz.",
    }),
  optionalConsent: z.boolean().optional().default(false),
  marketingOptIn: z.boolean().optional().default(false),
  claimToken: z.string().trim().optional(),
};

const registerSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("OWNER"),
    ...baseFields,
  }),
  z.object({
    role: z.literal("SERVICE_ADMIN"),
    ...baseFields,
    serviceName: z
      .string()
      .trim()
      .min(2, "Servis adı en az 2 karakter olmalıdır.")
      .max(100),
    city: z.string().trim().min(2, "İl bilgisi zorunludur.").max(50),
    district: z.string().trim().min(2, "İlçe bilgisi zorunludur.").max(50),
    tier: z.enum(["BASIC", "PRO"]).default("PRO"),
  }),
]);

export async function POST(request: Request) {
  const rl = checkRateLimit(request, {
    bucket: "auth:register",
    limit: 6,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Kayıt bilgileri geçersiz." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = normalizeEmail(data.email);

    let normalizedPhone: string | null = null;
    if (data.phone && data.phone.length > 0) {
      if (!isValidTrMobilePhone(data.phone)) {
        return NextResponse.json(
          {
            error:
              "Telefon numarası 05 ile başlayan tam 11 hane olmalıdır (örn. 0532 123 45 67).",
          },
          { status: 400 }
        );
      }
      normalizedPhone = normalizeTrPhone(data.phone);
      if (!normalizedPhone) {
        return NextResponse.json(
          { error: "Telefon girildiyse 05XX formatında olmalıdır." },
          { status: 400 }
        );
      }
    }

    let canonicalLoc: { city: string; district: string } | null = null;
    if (data.role === "SERVICE_ADMIN") {
      canonicalLoc = canonicalizeTrLocation(data.city, data.district);
      if (!canonicalLoc) {
        return NextResponse.json(
          {
            error:
              "Lütfen listeden geçerli bir Türkiye ili ve o ile bağlı bir ilçe seçiniz.",
          },
          { status: 400 }
        );
      }
    }

    const existingEmail = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingEmail) {
      return NextResponse.json(
        { error: "Bu e-posta adresi ile zaten bir hesap kayıtlı." },
        { status: 409 }
      );
    }

    if (normalizedPhone) {
      const existingPhone = await prisma.user.findUnique({
        where: { phone: normalizedPhone },
        select: { id: true },
      });
      if (existingPhone) {
        return NextResponse.json(
          { error: "Bu telefon numarası ile zaten bir hesap kayıtlı." },
          { status: 409 }
        );
      }
    }

    const passwordHash = hashPassword(data.password);
    const reqMeta = extractRequestMeta(request);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          phone: normalizedPhone,
          fullName: data.fullName,
          passwordHash,
          role:
            data.role === "SERVICE_ADMIN"
              ? UserRole.SERVICE_ADMIN
              : UserRole.OWNER,
        },
      });

      if (data.role === "SERVICE_ADMIN" && canonicalLoc) {
        const isPro = data.tier === "PRO";
        await tx.serviceCenter.create({
          data: {
            ownerId: user.id,
            name: data.serviceName,
            city: canonicalLoc.city,
            district: canonicalLoc.district,
            tier: isPro ? ServiceTier.PRO : ServiceTier.BASIC,
            proStatus: isPro ? ProApprovalStatus.TRIAL : ProApprovalStatus.NONE,
            trialEndsAt: isPro
              ? new Date(Date.now() + PRO_TRIAL_DAYS * 24 * 60 * 60 * 1000)
              : null,
            isVerified: false,
          },
        });

        await recordLegalConsentsBatch(tx, {
          userId: user.id,
          ipAddress: reqMeta.ipAddress,
          userAgent: reqMeta.userAgent,
          entries: [
            { consentType: LegalConsentType.KVKK_ACK, granted: true },
            { consentType: LegalConsentType.TERMS_ACK, granted: true },
            { consentType: LegalConsentType.PRICING_ACK, granted: true },
          ],
        });
      } else {
        await recordLegalConsentsBatch(tx, {
          userId: user.id,
          ipAddress: reqMeta.ipAddress,
          userAgent: reqMeta.userAgent,
          entries: [
            { consentType: LegalConsentType.KVKK_ACK, granted: true },
            { consentType: LegalConsentType.TERMS_ACK, granted: true },
            {
              consentType: LegalConsentType.POOL_SHARING,
              granted: data.optionalConsent,
            },
            {
              consentType: LegalConsentType.RECALL_CONTACT,
              granted: data.optionalConsent,
            },
            {
              consentType: LegalConsentType.MARKETING_OPT_IN,
              granted: data.marketingOptIn,
            },
          ],
        });
      }

      return user;
    });

    await writeAuditLog({
      actorUserId: createdUser.id,
      actorRole: createdUser.role,
      action: "USER_REGISTERED_WITH_CONSENT",
      targetType: "User",
      targetId: createdUser.id,
      metadata: {
        role: createdUser.role,
        acceptedTerms: true,
        optionalConsent: data.optionalConsent,
        marketingOptIn: data.marketingOptIn,
      },
    });

    let claimedVehicle = false;
    if (
      data.claimToken &&
      createdUser.role !== UserRole.SERVICE_ADMIN
    ) {
      const claimResult = await claimVehicleByApprovalToken({
        token: data.claimToken,
        userId: createdUser.id,
        grantConsents: data.optionalConsent,
      });
      claimedVehicle = claimResult.claimed;
    }

    await createAuthSession(createdUser.id, request.headers.get("user-agent"));

    // Non-blocking soft email activation (never blocks registration if mailer is unconfigured/slow)
    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;
    void createAndSendEmailVerification(
      {
        id: createdUser.id,
        email,
        fullName: createdUser.fullName,
      },
      origin
    ).catch((err) => {
      console.warn("email verification send skipped:", err);
    });

    return NextResponse.json(
      {
        ok: true,
        claimedVehicle,
        role: createdUser.role,
        redirectTo: getHomePathForRole(createdUser.role),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("email register error:", error);
    return NextResponse.json(
      { error: "Üyelik oluşturulurken bir hata oluştu." },
      { status: 500 }
    );
  }
}
