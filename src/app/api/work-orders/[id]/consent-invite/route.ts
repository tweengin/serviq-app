import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { UserRole, WorkOrderStatus } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser, hashSessionToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";
import { isServiceProActive } from "@/lib/work-order-access";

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

  const rl = checkRateLimit(request, {
    bucket: "work-orders:consent-invite",
    limit: 20,
    windowMs: 60_000,
    userId: user.id,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Geçersiz oturum ID." }, { status: 400 });
  }

  const session = await prisma.workOrderSession.findUnique({
    where: { id },
    include: {
      serviceCenter: true,
      vehicle: {
        select: {
          id: true,
          brand: true,
          model: true,
          year: true,
          ownerId: true,
        },
      },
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
      { error: "Bu iş emri oturumu artık aktif değil." },
      { status: 409 }
    );
  }

  if (!isServiceProActive(session.serviceCenter)) {
    return NextResponse.json(
      {
        error:
          "Anlık geçmiş paylaşım onay linki yalnızca aktif PRO üye servisler tarafından oluşturulabilir.",
      },
      { status: 403 }
    );
  }

  const rawToken = randomBytes(24).toString("hex");
  const consentTokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.workOrderSession.update({
    where: { id: session.id },
    data: {
      consentTokenHash,
      consentTokenExpiresAt: expiresAt,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "WORK_ORDER_CONSENT_INVITE_CREATED",
    targetType: "WorkOrderSession",
    targetId: session.id,
    metadata: {
      serviceCenterId: session.serviceCenterId,
      vehicleId: session.vehicle.id,
      isUnclaimed: session.vehicle.ownerId === null,
    },
  });

  const approvalUrl = `/onay/${rawToken}`;
  const origin = new URL(request.url).origin;
  const fullUrl = `${origin}${approvalUrl}`;
  const whatsappMessage = `Merhaba, ${session.serviceCenter.name} olarak ${session.vehicle.year} ${session.vehicle.brand} ${session.vehicle.model} aracınızın geçmiş bakım özetini yalnızca bu servis oturumunda görebilmemiz için tek tıkla onay verebilirsiniz: ${fullUrl}`;

  // Zero-Knowledge: Never expose VIN, plate, or owner PII
  return NextResponse.json({
    ok: true,
    approvalUrl,
    fullUrl,
    expiresAt: expiresAt.toISOString(),
    whatsappMessage,
  });
}
