import { NextResponse } from "next/server";
import { UserRole, WorkOrderStatus } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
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
  const session = await prisma.workOrderSession.findUnique({
    where: { id },
    select: { id: true, serviceCenterId: true, status: true },
  });

  if (!session) {
    return NextResponse.json(
      { error: "İş emri oturumu bulunamadı." },
      { status: 404 }
    );
  }

  const ownsCenter = user.serviceCenters.some(
    (sc) => sc.id === session.serviceCenterId
  );
  if (!ownsCenter && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  await prisma.workOrderSession.update({
    where: { id: session.id },
    data: {
      status: WorkOrderStatus.COMPLETED,
      closedAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true });
}
