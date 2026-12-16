import { NextResponse } from "next/server";
import { ConsentScope, ConsentStatus, UserRole } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const consentSchema = z.object({
  enabled: z.boolean(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { id: vehicleId } = await context.params;
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    select: { id: true, ownerId: true },
  });

  if (!vehicle) {
    return NextResponse.json({ error: "Araç bulunamadı." }, { status: 404 });
  }
  if (!vehicle.ownerId) {
    return NextResponse.json(
      { error: "Araç henüz bir kullanıcı hesabına bağlı değil." },
      { status: 400 }
    );
  }
  const vehicleOwnerId = vehicle.ownerId;
  if (vehicleOwnerId !== user.id && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = consentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçersiz izin isteği." }, { status: 400 });
  }

  const existing = await prisma.vehicleConsent.findFirst({
    where: {
      vehicleId: vehicle.id,
      scope: ConsentScope.SERVICE_HISTORY_READ,
    },
    orderBy: { grantedAt: "desc" },
  });

  const nextStatus = parsed.data.enabled
    ? ConsentStatus.ACTIVE
    : ConsentStatus.REVOKED;

  if (existing) {
    await prisma.vehicleConsent.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        revokedAt: parsed.data.enabled ? null : new Date(),
        grantedAt: parsed.data.enabled ? new Date() : existing.grantedAt,
      },
    });
  } else if (parsed.data.enabled) {
    await prisma.vehicleConsent.create({
      data: {
        vehicleId: vehicle.id,
        grantedByUserId: vehicleOwnerId,
        scope: ConsentScope.SERVICE_HISTORY_READ,
        status: ConsentStatus.ACTIVE,
      },
    });
  }

  return NextResponse.json({ ok: true, enabled: parsed.data.enabled });
}
