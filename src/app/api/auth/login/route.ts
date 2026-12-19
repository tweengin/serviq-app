import { NextResponse } from "next/server";
import { z } from "zod";
import { createAuthSession, getHomePathForRole } from "@/lib/auth";
import { EMAIL_STRICT_REGEX } from "@/lib/format-validation";
import { normalizeEmail, verifyPassword } from "@/lib/password-core";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";
import { claimVehicleByApprovalToken } from "@/lib/vehicle-claim";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta adresi giriniz.")
    .regex(EMAIL_STRICT_REGEX, "Geçerli bir e-posta adresi giriniz."),
  password: z.string().min(1, "Şifre zorunludur."),
  claimToken: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(request, {
    bucket: "auth:login",
    limit: 10,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz giriş bilgisi." },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.passwordHash || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "E-posta adresi veya şifre hatalı." },
        { status: 401 }
      );
    }

    if (
      parsed.data.claimToken &&
      user.role !== "SERVICE_ADMIN"
    ) {
      await claimVehicleByApprovalToken({
        token: parsed.data.claimToken,
        userId: user.id,
        grantConsents: true,
      });
    }

    await createAuthSession(user.id, request.headers.get("user-agent"));

    return NextResponse.json({
      ok: true,
      role: user.role,
      redirectTo: getHomePathForRole(user.role),
    });
  } catch (error) {
    console.error("email login error:", error);
    return NextResponse.json(
      { error: "Giriş işlemi sırasında bir hata oluştu." },
      { status: 500 }
    );
  }
}
