import { NextResponse } from "next/server";
import { PlateChangeStatus, UserRole } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const decisionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ proposalId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { proposalId } = await context.params;
  const body = await request.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçersiz işlem." }, { status: 400 });
  }

  const proposal = await prisma.plateChangeProposal.findUnique({
    where: { id: proposalId },
    include: {
      vehicle: { select: { id: true, ownerId: true } },
    },
  });

  if (!proposal) {
    return NextResponse.json(
      { error: "Plaka değişiklik talebi bulunamadı." },
      { status: 404 }
    );
  }

  if (
    proposal.vehicle.ownerId !== user.id &&
    user.role !== UserRole.PLATFORM_ADMIN
  ) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  if (proposal.status !== PlateChangeStatus.PENDING) {
    return NextResponse.json(
      { error: "Bu plaka talebi zaten sonuçlandırılmış." },
      { status: 409 }
    );
  }

  const now = new Date();

  if (parsed.data.action === "APPROVE") {
    await prisma.$transaction([
      prisma.vehicle.update({
        where: { id: proposal.vehicle.id },
        data: {
          plateEncrypted: proposal.newPlateEncrypted,
          plateHash: proposal.newPlateHash,
        },
      }),
      prisma.plateChangeProposal.update({
        where: { id: proposal.id },
        data: { status: PlateChangeStatus.APPROVED, resolvedAt: now },
      }),
      prisma.plateChangeProposal.updateMany({
        where: {
          vehicleId: proposal.vehicle.id,
          status: PlateChangeStatus.PENDING,
          id: { not: proposal.id },
        },
        data: { status: PlateChangeStatus.REJECTED, resolvedAt: now },
      }),
    ]);
  } else {
    await prisma.plateChangeProposal.update({
      where: { id: proposal.id },
      data: { status: PlateChangeStatus.REJECTED, resolvedAt: now },
    });
  }

  return NextResponse.json({ ok: true, action: parsed.data.action });
}
