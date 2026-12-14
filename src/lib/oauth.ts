import "server-only";
import { OAuthProvider, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/password-core";

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function getAppOrigin(requestUrl: string): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    new URL(requestUrl).origin
  );
}

export async function findOrCreateOAuthUser(params: {
  provider: OAuthProvider;
  providerAccountId: string;
  email?: string | null;
  fullName?: string | null;
}) {
  const existingLink = await prisma.oAuthAccount.findUnique({
    where: {
      provider_providerAccountId: {
        provider: params.provider,
        providerAccountId: params.providerAccountId,
      },
    },
    include: { user: true },
  });

  if (existingLink) {
    return existingLink.user;
  }

  const normalizedEmail = params.email ? normalizeEmail(params.email) : null;

  if (normalizedEmail) {
    const existingByEmail = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingByEmail) {
      await prisma.oAuthAccount.create({
        data: {
          userId: existingByEmail.id,
          provider: params.provider,
          providerAccountId: params.providerAccountId,
          email: normalizedEmail,
        },
      });
      return existingByEmail;
    }
  }

  const displayName =
    params.fullName?.trim() ||
    (normalizedEmail ? normalizedEmail.split("@")[0] : "SERVIQ Kullanıcısı");

  return prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        email: normalizedEmail,
        fullName: displayName,
        role: UserRole.OWNER,
      },
    });

    await tx.oAuthAccount.create({
      data: {
        userId: createdUser.id,
        provider: params.provider,
        providerAccountId: params.providerAccountId,
        email: normalizedEmail,
      },
    });

    return createdUser;
  });
}
