import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

const messageSchema = z.object({
  serviceCenterId: z.string().min(5),
  subject: z.string().trim().min(3, "Konu en az 3 karakter olmalıdır.").max(100),
  body: z.string().trim().min(5, "Mesaj en az 5 karakter olmalıdır.").max(500),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== UserRole.OWNER && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz mesaj." },
      { status: 400 }
    );
  }

  const serviceCenter = await prisma.serviceCenter.findUnique({
    where: { id: parsed.data.serviceCenterId },
  });

  if (!serviceCenter) {
    return NextResponse.json({ error: "Servis bulunamadı." }, { status: 404 });
  }

  if (!isServiceProActive(serviceCenter)) {
    return NextResponse.json(
      { error: "Bu servis müşteri mesajlaşmasına yalnızca PRO pakette açıktır." },
      { status: 403 }
    );
  }

  const created = await prisma.serviceMessage.create({
    data: {
      serviceCenterId: serviceCenter.id,
      senderUserId: user.id,
      subject: parsed.data.subject,
      body: parsed.data.body,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "CUSTOMER_MESSAGE_SENT",
    targetType: "ServiceMessage",
    targetId: created.id,
    metadata: { serviceCenterId: serviceCenter.id },
  });

  return NextResponse.json({ ok: true, messageId: created.id }, { status: 201 });
}
