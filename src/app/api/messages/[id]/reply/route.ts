import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

const replySchema = z.object({
  reply: z.string().trim().min(3, "Yanıt en az 3 karakter olmalıdır.").max(500),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { id } = await context.params;
  const msg = await prisma.serviceMessage.findUnique({
    where: { id },
    include: { serviceCenter: true },
  });

  if (!msg) {
    return NextResponse.json({ error: "Mesaj bulunamadı." }, { status: 404 });
  }

  const ownsCenter = user.serviceCenters.some(
    (sc) => sc.id === msg.serviceCenterId
  );
  if (!ownsCenter && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  if (!isServiceProActive(msg.serviceCenter)) {
    return NextResponse.json(
      { error: "Mesaj yanıtlama yalnızca PRO servisler için aktiftir." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz yanıt." },
      { status: 400 }
    );
  }

  await prisma.serviceMessage.update({
    where: { id: msg.id },
    data: {
      serviceReply: parsed.data.reply,
      repliedAt: new Date(),
      ownerReadAt: null,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "SERVICE_MESSAGE_REPLIED",
    targetType: "ServiceMessage",
    targetId: msg.id,
    metadata: { serviceCenterId: msg.serviceCenterId },
  });

  return NextResponse.json({ ok: true });
}
