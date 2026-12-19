import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizeTrPhone } from "@/lib/phone";
import { isValidTrMobilePhone } from "@/lib/format-validation";
import { generateOtpCode, hashOtp, OTP_TTL_MINUTES } from "@/lib/auth";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";

const requestOtpSchema = z.object({
  phone: z.string().min(10, "Geçerli bir cep telefonu numarası giriniz."),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(request, {
    bucket: "auth:request-otp",
    limit: 5,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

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
    const parsed = requestOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir Türkiye cep telefonu numarası girin (05XX XXX XX XX)." },
        { status: 400 }
      );
    }

    if (!isValidTrMobilePhone(parsed.data.phone)) {
      return NextResponse.json(
        { error: "Telefon numarası 05 ile başlayan 11 hane olmalıdır." },
        { status: 400 }
      );
    }

    const phone = normalizeTrPhone(parsed.data.phone);
    if (!phone) {
      return NextResponse.json(
        { error: "Telefon numarası 05XX ile başlamalıdır." },
        { status: 400 }
      );
    }

    const code = generateOtpCode();
    const codeHash = hashOtp(phone, code);
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    await prisma.$transaction([
      prisma.otpCode.updateMany({
        where: { phone, consumedAt: null },
        data: { consumedAt: new Date() },
      }),
      prisma.otpCode.create({
        data: {
          phone,
          codeHash,
          expiresAt,
        },
      }),
    ]);

    const existingUser = await prisma.user.findUnique({
      where: { phone },
      select: { id: true, role: true },
    });

    if (process.env.NODE_ENV !== "production") {
      console.log(
        `\n==================================================\n[SERVIQ LOCAL OTP] Telefon: ${phone} | Kod: ${code} (${OTP_TTL_MINUTES} dk geçerli)\n==================================================\n`
      );
    } else {
      console.log(`[SERVIQ OTP] Telefon: ${phone} | Kod: ${code}`);
    }

    return NextResponse.json({
      ok: true,
      phone,
      isNewUser: !existingUser,
      expiresInSeconds: OTP_TTL_MINUTES * 60,
    });
  } catch (error) {
    console.error("request-otp error:", error);
    return NextResponse.json(
      { error: "Doğrulama kodu oluşturulamadı." },
      { status: 500 }
    );
  }
}
