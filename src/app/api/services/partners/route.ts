import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

const partnerToggleSchema = z.object({
  insuranceCompanyId: z.string().min(5),
  enabled: z.boolean(),
});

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

  const serviceCenter =
    user.serviceCenters[0] ??
    (user.role === UserRole.PLATFORM_ADMIN
      ? await prisma.serviceCenter.findFirst({ orderBy: { createdAt: "asc" } })
      : null);

  if (!serviceCenter) {
    return NextResponse.json({ error: "Servis bulunamadı." }, { status: 404 });
  }

  if (!isServiceProActive(serviceCenter)) {
    return NextResponse.json(
      { error: "Anlaşmalı sigorta/kasko vitrini yalnızca PRO pakette aktiftir." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const parsed = partnerToggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçersiz seçim." }, { status: 400 });
  }

  const { insuranceCompanyId, enabled } = parsed.data;

  if (enabled) {
    await prisma.serviceInsurancePartner.upsert({
      where: {
        serviceCenterId_insuranceCompanyId: {
          serviceCenterId: serviceCenter.id,
          insuranceCompanyId,
        },
      },
      update: {},
      create: {
        serviceCenterId: serviceCenter.id,
        insuranceCompanyId,
      },
    });
  } else {
    await prisma.serviceInsurancePartner.deleteMany({
      where: {
        serviceCenterId: serviceCenter.id,
        insuranceCompanyId,
      },
    });
  }

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "INSURANCE_PARTNER_UPDATED",
    targetType: "ServiceCenter",
    targetId: serviceCenter.id,
    metadata: { insuranceCompanyId, enabled },
  });

  return NextResponse.json({ ok: true, enabled });
}
