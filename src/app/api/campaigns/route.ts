import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

const campaignSchema = z.object({
  title: z.string().trim().min(4, "Kampanya başlığı en az 4 karakter olmalıdır.").max(100),
  discountBadge: z.string().trim().min(2, "Kampanya rozeti zorunludur.").max(30),
  description: z.string().trim().max(300).optional().nullable(),
  validUntil: z.string().optional().nullable(),
});

async function resolveServiceCenter(userId: string, role: UserRole) {
  const userCenter = await prisma.serviceCenter.findFirst({
    where: { ownerId: userId },
  });
  if (userCenter) return userCenter;
  if (role === UserRole.PLATFORM_ADMIN) {
    return prisma.serviceCenter.findFirst({ orderBy: { createdAt: "asc" } });
  }
  return null;
}

export async function GET() {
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

  const serviceCenter = await resolveServiceCenter(user.id, user.role);
  if (!serviceCenter) {
    return NextResponse.json({ campaigns: [] });
  }

  const campaigns = await prisma.serviceCampaign.findMany({
    where: { serviceCenterId: serviceCenter.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ campaigns });
}

export async function POST(request: Request) {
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

  const serviceCenter = await resolveServiceCenter(user.id, user.role);
  if (!serviceCenter) {
    return NextResponse.json({ error: "Servis bulunamadı." }, { status: 404 });
  }

  if (!isServiceProActive(serviceCenter)) {
    return NextResponse.json(
      { error: "Kampanya düzenleme yalnızca PRO servisler için aktiftir." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = campaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz kampanya bilgisi." },
      { status: 400 }
    );
  }

  const validDate = parsed.data.validUntil
    ? new Date(parsed.data.validUntil)
    : null;

  const created = await prisma.serviceCampaign.create({
    data: {
      serviceCenterId: serviceCenter.id,
      title: parsed.data.title,
      discountBadge: parsed.data.discountBadge,
      description: parsed.data.description || null,
      validUntil:
        validDate && !Number.isNaN(validDate.getTime()) ? validDate : null,
      isActive: true,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "CAMPAIGN_CREATED",
    targetType: "ServiceCampaign",
    targetId: created.id,
    metadata: {
      serviceCenterId: serviceCenter.id,
      discountBadge: created.discountBadge,
    },
  });

  return NextResponse.json({ ok: true, campaign: created }, { status: 201 });
}
