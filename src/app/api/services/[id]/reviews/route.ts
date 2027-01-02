import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(5, "Yorum en az 5 karakter olmalıdır.")
    .max(400, "Yorum 400 karakteri aşamaz."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== UserRole.OWNER && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }
  if (
    user.role !== UserRole.PLATFORM_ADMIN &&
    user.email &&
    !user.emailVerifiedAt
  ) {
    return NextResponse.json(
      {
        code: "EMAIL_VERIFICATION_REQUIRED",
        error: "Yorum yazmak için önce e-posta adresinizi doğrulamanız gerekiyor.",
      },
      { status: 403 }
    );
  }

  const { id: serviceCenterId } = await context.params;
  const serviceCenter = await prisma.serviceCenter.findUnique({
    where: { id: serviceCenterId },
    select: { id: true },
  });

  if (!serviceCenter) {
    return NextResponse.json({ error: "Servis bulunamadı." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz yorum." },
      { status: 400 }
    );
  }

  const review = await prisma.serviceReview.create({
    data: {
      serviceCenterId: serviceCenter.id,
      authorUserId: user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "SERVICE_REVIEW_CREATED",
    targetType: "ServiceReview",
    targetId: review.id,
    metadata: { serviceCenterId: serviceCenter.id, rating: parsed.data.rating },
  });

  return NextResponse.json({ ok: true, reviewId: review.id }, { status: 201 });
}
