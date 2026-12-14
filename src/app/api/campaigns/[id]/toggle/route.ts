import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { id } = await context.params;
  const campaign = await prisma.serviceCampaign.findUnique({
    where: { id },
    include: { serviceCenter: true },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Kampanya bulunamadı." }, { status: 404 });
  }

  const ownsCenter = user.serviceCenters.some(
    (sc) => sc.id === campaign.serviceCenterId
  );
  if (!ownsCenter && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  if (!isServiceProActive(campaign.serviceCenter)) {
    return NextResponse.json(
      { error: "Kampanya yönetimi yalnızca PRO servisler için aktiftir." },
      { status: 403 }
    );
  }

  const updated = await prisma.serviceCampaign.update({
    where: { id: campaign.id },
    data: { isActive: !campaign.isActive },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "CAMPAIGN_TOGGLED",
    targetType: "ServiceCampaign",
    targetId: updated.id,
    metadata: { isActive: updated.isActive },
  });

  return NextResponse.json({ ok: true, isActive: updated.isActive });
}
