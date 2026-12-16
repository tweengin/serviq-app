import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const replySchema = z.object({
  reply: z
    .string()
    .trim()
    .min(3, "Yanıt en az 3 karakter olmalıdır.")
    .max(400),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ reviewId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { reviewId } = await context.params;
  const review = await prisma.serviceReview.findUnique({
    where: { id: reviewId },
    select: { id: true, serviceCenterId: true },
  });

  if (!review) {
    return NextResponse.json({ error: "Yorum bulunamadı." }, { status: 404 });
  }

  const ownsCenter = user.serviceCenters.some(
    (sc) => sc.id === review.serviceCenterId
  );
  if (!ownsCenter && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz yanıt." },
      { status: 400 }
    );
  }

  await prisma.serviceReview.update({
    where: { id: review.id },
    data: {
      serviceReply: parsed.data.reply,
      repliedAt: new Date(),
      ownerReadAt: null,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "SERVICE_REVIEW_REPLIED",
    targetType: "ServiceReview",
    targetId: review.id,
    metadata: { serviceCenterId: review.serviceCenterId },
  });

  return NextResponse.json({ ok: true });
}
