import "server-only";
import { cache } from "react";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "serviq_session";
export const SESSION_TTL_DAYS = 7;
export const OTP_TTL_MINUTES = 5;
export const OTP_MAX_ATTEMPTS = 5;
export const PRO_TRIAL_DAYS = 90;

function readHmacSecret(): Buffer {
  const raw = process.env.SERVIQ_HMAC_SECRET;
  if (!raw || !/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error("SERVIQ_HMAC_SECRET must be a 64-character hex string.");
  }
  return Buffer.from(raw, "hex");
}

export function generateOtpCode(): string {
  return String(randomInt(100000, 1000000));
}

export function hashOtp(phone: string, code: string): string {
  return createHmac("sha256", readHmacSecret())
    .update(`otp:${phone}:${code}`, "utf8")
    .digest("hex");
}

export function verifyOtpHash(phone: string, code: string, expectedHash: string): boolean {
  const candidate = Buffer.from(hashOtp(phone, code), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function getHomePathForRole(role: UserRole): string {
  switch (role) {
    case UserRole.PLATFORM_ADMIN:
      return "/admin";
    case UserRole.SERVICE_ADMIN:
      return "/servis";
    case UserRole.OWNER:
    default:
      return "/panel";
  }
}

export async function createAuthSession(
  userId: string,
  userAgent?: string | null
): Promise<void> {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.authSession.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      userAgent: userAgent?.slice(0, 255) ?? null,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    expires: expiresAt,
  });
}

export async function revokeAuthSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.authSession.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export const getCurrentUser = cache(async () => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          serviceCenters: true,
        },
      },
    },
  });

  if (!session || session.revokedAt !== null || session.expiresAt <= new Date()) {
    return null;
  }

  return session.user;
});

export async function requireUser(allowedRoles?: UserRole[]) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/giris");
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect(getHomePathForRole(user.role));
  }

  return user;
}
