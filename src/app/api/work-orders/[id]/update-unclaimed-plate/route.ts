import { NextResponse } from "next/server";
import { UserRole, WorkOrderStatus } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { computeHmacHash, encryptSensitive } from "@/lib/crypto";
import { TR_PLATE_REGEX } from "@/lib/format-validation";
import { prisma } from "@/lib/prisma";

const updatePlateSchema = z.object({
  plate: z
    .string()
    .transform((p) => p.trim().toUpperCase().replace(/[\s-]+/g, ""))
    .refine(
      (p) => TR_PLATE_REGEX.test(p),
      "Geçerli bir Türkiye plakası giriniz (örn. 34ABC123)."
    ),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (
    user.role !== UserRole.SERVICE_ADMIN &&
    user.role !== UserRole.PLATFORM_ADMIN
  ) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const { id } = await context.params;
  const session = await prisma.workOrderSession.findUnique({
    where: { id },
    include: {
      vehicle: { select: { id: true, ownerId: true } },
    },
  });

  if (!session) {
    return NextResponse.json(
      { error: "İş emri oturumu bulunamadı." },
      { status: 404 }
    );
  }

  const ownsService = user.serviceCenters.some(
    (sc) => sc.id === session.serviceCenterId
  );
  if (user.role !== UserRole.PLATFORM_ADMIN && !ownsService) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  if (
    session.status !== WorkOrderStatus.ACTIVE ||
    session.expiresAt <= new Date()
  ) {
    return NextResponse.json(
      { error: "Bu oturum artık aktif değil." },
      { status: 409 }
    );
  }

  if (session.vehicle.ownerId !== null) {
    return NextResponse.json(
      {
        error:
          "Bu araç kayıtlı bir kullanıcıya ait. Plaka değişikliği yalnızca araç sahibinin onayıyla yapılabilir.",
      },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = updatePlateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz plaka." },
      { status: 400 }
    );
  }

  const newPlate = parsed.data.plate;
  const newPlateHash = computeHmacHash(newPlate);

  const conflict = await prisma.vehicle.findFirst({
    where: {
      plateHash: newPlateHash,
      id: { not: session.vehicle.id },
    },
    select: { id: true },
  });

  if (conflict) {
    return NextResponse.json(
      {
        code: "PLATE_IN_USE_BY_OTHER_VIN",
        error:
          "Bu plaka sistemde farklı bir şase numarasına kayıtlı görünüyor; güncelleme yapılamadı.",
      },
      { status: 409 }
    );
  }

  await prisma.vehicle.update({
    where: { id: session.vehicle.id },
    data: {
      plateEncrypted: encryptSensitive(newPlate),
      plateHash: newPlateHash,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "SERVICE_UPDATED_UNCLAIMED_VEHICLE_PLATE",
    targetType: "Vehicle",
    targetId: session.vehicle.id,
    metadata: { serviceCenterId: session.serviceCenterId, sessionId: session.id },
  });

  return NextResponse.json({ ok: true });
}
