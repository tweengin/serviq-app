import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/audit";
import { getHomePathForRole, hashSessionToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawToken = searchParams.get("token")?.trim() ?? "";
  const wantsJson = (request.headers.get("accept") ?? "").includes(
    "application/json"
  );

  if (!rawToken || rawToken.length < 16) {
    if (wantsJson) {
      return NextResponse.json(
        { error: "Geçersiz doğrulama bağlantısı." },
        { status: 400 }
      );
    }
    return NextResponse.redirect(
      new URL("/panel?emailVerified=invalid", request.url)
    );
  }

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const record = await prisma.emailVerificationToken.findFirst({
    where: {
      tokenHash,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    include: {
      user: { select: { id: true, role: true, emailVerifiedAt: true } },
    },
  });

  if (!record) {
    if (wantsJson) {
      return NextResponse.json(
        { error: "Doğrulama bağlantısı geçersiz veya süresi dolmuş." },
        { status: 400 }
      );
    }
    return NextResponse.redirect(
      new URL("/panel?emailVerified=expired", request.url)
    );
  }

  await prisma.$transaction([
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { consumedAt: now },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: record.user.emailVerifiedAt ?? now },
    }),
  ]);

  await writeAuditLog({
    actorUserId: record.userId,
    actorRole: record.user.role,
    action: "EMAIL_VERIFIED",
    targetType: "User",
    targetId: record.userId,
  });

  if (wantsJson) {
    return NextResponse.json({ ok: true });
  }

  const homePath = getHomePathForRole(record.user.role);
  return NextResponse.redirect(
    new URL(`${homePath}?emailVerified=1`, request.url)
  );
}
