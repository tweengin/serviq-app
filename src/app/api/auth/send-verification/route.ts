import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAndSendEmailVerification } from "@/lib/email-mailer";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  if (!user.email) {
    return NextResponse.json(
      { error: "Hesabınızda tanımlı bir e-posta adresi bulunmuyor." },
      { status: 400 }
    );
  }

  if (user.emailVerifiedAt) {
    return NextResponse.json({
      ok: true,
      alreadyVerified: true,
      message: "E-posta adresiniz zaten doğrulanmış.",
    });
  }

  const rl = checkRateLimit(request, {
    bucket: "auth:send-verification",
    limit: 3,
    windowMs: 10 * 60_000,
    userId: user.id,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;

  const result = await createAndSendEmailVerification(
    { id: user.id, email: user.email, fullName: user.fullName },
    origin
  );

  if (!result.sent) {
    if (result.reason === "MAILER_NOT_CONFIGURED") {
      return NextResponse.json(
        {
          ok: false,
          code: "MAILER_NOT_CONFIGURED",
          error:
            "E-posta gönderim servisi henüz yapılandırılmadı. Daha sonra tekrar deneyin.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      {
        ok: false,
        error: "Doğrulama e-postası gönderilemedi. Lütfen tekrar deneyin.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: "Doğrulama bağlantısı e-posta adresinize gönderildi.",
  });
}
