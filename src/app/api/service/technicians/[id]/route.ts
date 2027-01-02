import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

export async function DELETE(
  _request: Request,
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
  const serviceCenter =
    user.serviceCenters[0] ??
    (user.role === UserRole.PLATFORM_ADMIN
      ? await prisma.serviceCenter.findFirst({ orderBy: { createdAt: "asc" } })
      : null);

  if (!serviceCenter) {
    return NextResponse.json(
      { error: "Servis işletmesi bulunamadı." },
      { status: 404 }
    );
  }

  if (!isServiceProActive(serviceCenter)) {
    return NextResponse.json(
      { error: "Bu işlem yalnızca aktif PRO servislerde kullanılabilir." },
      { status: 403 }
    );
  }

  const existing = await prisma.serviceTechnician.findFirst({
    where: { id, serviceCenterId: serviceCenter.id, isActive: true },
    select: { id: true, fullName: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Usta bulunamadı." }, { status: 404 });
  }

  // Soft-archive so past maintenance records keep their recorded technician name
  await prisma.serviceTechnician.update({
    where: { id: existing.id },
    data: { isActive: false },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "SERVICE_TECHNICIAN_ARCHIVED",
    targetType: "ServiceTechnician",
    targetId: existing.id,
    metadata: { serviceCenterId: serviceCenter.id, fullName: existing.fullName },
  });

  return NextResponse.json({ ok: true });
}
