import { NextResponse } from "next/server";
import { ProApprovalStatus, ServiceTier, UserRole } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeTrPhone } from "@/lib/phone";
import { canonicalizeTrLocation } from "@/data/tr-locations";
import {
  createAuthSession,
  getHomePathForRole,
  OTP_MAX_ATTEMPTS,
  PRO_TRIAL_DAYS,
  verifyOtpHash,
} from "@/lib/auth";

const registrationSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("OWNER"),
    fullName: z.string().trim().min(2, "Ad soyad en az 2 karakter olmalıdır.").max(80),
  }),
  z.object({
    role: z.literal("SERVICE_ADMIN"),
    fullName: z.string().trim().min(2, "Yetkili adı en az 2 karakter olmalıdır.").max(80),
    serviceName: z.string().trim().min(2, "Servis adı en az 2 karakter olmalıdır.").max(100),
    city: z.string().trim().min(2, "İl bilgisi zorunludur.").max(50),
    district: z.string().trim().min(2, "İlçe bilgisi zorunludur.").max(50),
    tier: z.enum(["BASIC", "PRO"]).default("PRO"),
  }),
]);

const verifyOtpSchema = z.object({
  phone: z.string().min(10),
  code: z.string().trim().regex(/^\d{6}$/, "6 haneli doğrulama kodunu giriniz."),
  registration: registrationSchema.optional(),
});

export async function POST(request: Request) {
  if (process.env.ENABLE_PHONE_OTP !== "true") {
    return NextResponse.json(
      {
        error:
          "SMS/WhatsApp OTP girişi şu an kapalı. Lütfen E-posta veya Google ile devam edin.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz doğrulama bilgisi." },
        { status: 400 }
      );
    }

    const phone = normalizeTrPhone(parsed.data.phone);
    if (!phone) {
      return NextResponse.json(
        { error: "Geçersiz telefon numarası." },
        { status: 400 }
      );
    }

    const otpRecord = await prisma.otpCode.findFirst({
      where: {
        phone,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!otpRecord) {
      return NextResponse.json(
        { error: "Doğrulama kodunun süresi dolmuş veya geçersiz. Yeni kod isteyin." },
        { status: 401 }
      );
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      return NextResponse.json(
        { error: "Çok fazla hatalı deneme. Lütfen yeni kod isteyin." },
        { status: 429 }
      );
    }

    const isValid = verifyOtpHash(phone, parsed.data.code, otpRecord.codeHash);
    if (!isValid) {
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json(
        { error: "Doğrulama kodu hatalı." },
        { status: 401 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { phone },
    });

    let authenticatedUser = existingUser;

    if (!authenticatedUser) {
      if (!parsed.data.registration) {
        return NextResponse.json(
          { error: "Yeni hesap oluşturmak için kayıt bilgilerini doldurunuz." },
          { status: 400 }
        );
      }

      const reg = parsed.data.registration;
      let canonicalLoc: { city: string; district: string } | null = null;
      if (reg.role === "SERVICE_ADMIN") {
        canonicalLoc = canonicalizeTrLocation(reg.city, reg.district);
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

      authenticatedUser = await prisma.$transaction(async (tx) => {
        await tx.otpCode.update({
          where: { id: otpRecord.id },
          data: { consumedAt: new Date() },
        });

        const createdUser = await tx.user.create({
          data: {
            phone,
            fullName: reg.fullName,
            role: reg.role === "SERVICE_ADMIN" ? UserRole.SERVICE_ADMIN : UserRole.OWNER,
          },
        });

        if (reg.role === "SERVICE_ADMIN" && canonicalLoc) {
          const isPro = reg.tier === "PRO";
          await tx.serviceCenter.create({
            data: {
              ownerId: createdUser.id,
              name: reg.serviceName,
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
        }

        return createdUser;
      });
    } else {
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { consumedAt: new Date() },
      });
    }

    await createAuthSession(authenticatedUser.id, request.headers.get("user-agent"));

    return NextResponse.json({
      ok: true,
      role: authenticatedUser.role,
      redirectTo: getHomePathForRole(authenticatedUser.role),
    });
  } catch (error) {
    console.error("verify-otp error:", error);
    return NextResponse.json(
      { error: "Giriş doğrulaması sırasında bir hata oluştu." },
      { status: 500 }
    );
  }
}
