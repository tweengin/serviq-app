import "server-only";
import { randomBytes } from "node:crypto";
import { hashSessionToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const VERIFICATION_TTL_HOURS = 24;
const BREVO_TIMEOUT_MS = 7_000;

export async function sendVerificationEmail(params: {
  toEmail: string;
  toName: string;
  verifyUrl: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[email-mailer] BREVO_API_KEY unset. Dev verify link for ${params.toEmail}: ${params.verifyUrl}`
      );
    }
    return { sent: false, reason: "MAILER_NOT_CONFIGURED" };
  }

  const fromEmail =
    process.env.MAIL_FROM_EMAIL?.trim() || "noreply@serviq.tr";
  const fromName = process.env.MAIL_FROM_NAME?.trim() || "SERVIQ";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BREVO_TIMEOUT_MS);

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: params.toEmail, name: params.toName }],
        subject: "SERVIQ — E-posta Adresinizi Doğrulayın",
        htmlContent: `
          <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;color:#0f172a">
            <h2 style="margin:0 0 12px">Merhaba ${params.toName.replace(/[<>&]/g, "")},</h2>
            <p style="font-size:14px;line-height:1.6;margin:0 0 18px">
              SERVIQ hesabınızda yorum yazma ve sahiplik doğrulama gibi güvenli işlemleri kullanmak için e-posta adresinizi doğrulayın.
            </p>
            <a href="${params.verifyUrl}" style="display:inline-block;background:#2457e6;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:10px;font-size:14px">
              E-posta Adresimi Doğrula
            </a>
            <p style="font-size:12px;color:#64748b;margin:18px 0 0">
              Bu bağlantı 24 saat geçerlidir. Bu işlemi siz başlatmadıysanız bu e-postayı yok sayabilirsiniz.
            </p>
          </div>
        `,
        textContent: `Merhaba ${params.toName},\n\nE-posta adresinizi doğrulamak için bu bağlantıyı açın (24 saat geçerlidir):\n${params.verifyUrl}\n`,
      }),
    });

    if (!res.ok) {
      console.warn(`[email-mailer] brevo HTTP ${res.status}`);
      return { sent: false, reason: `BREVO_${res.status}` };
    }

    return { sent: true };
  } catch (err) {
    console.warn(
      "[email-mailer] send error:",
      err instanceof Error ? err.message : err
    );
    return { sent: false, reason: "SEND_ERROR" };
  } finally {
    clearTimeout(timer);
  }
}

export async function createAndSendEmailVerification(
  user: { id: string; email: string; fullName: string },
  origin: string
): Promise<{ sent: boolean; reason?: string; verifyUrl: string }> {
  const rawToken = randomBytes(24).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + VERIFICATION_TTL_HOURS * 60 * 60 * 1000
  );

  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const cleanOrigin = origin.replace(/\/+$/, "");
  const verifyUrl = `${cleanOrigin}/api/auth/verify-email?token=${encodeURIComponent(
    rawToken
  )}`;

  const result = await sendVerificationEmail({
    toEmail: user.email,
    toName: user.fullName,
    verifyUrl,
  });

  return { ...result, verifyUrl };
}
