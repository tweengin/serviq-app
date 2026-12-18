import { NextResponse } from "next/server";
import { AnnouncementAudience, UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  badge: z.string().trim().min(1).max(32).optional(),
  title: z.string().trim().min(3).max(120).optional(),
  body: z.string().trim().min(5).max(400).optional(),
  audience: z.enum(["ALL", "LANDING", "OWNER", "SERVICE"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz güncelleme." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updated = await prisma.siteAnnouncement.update({
    where: { id },
    data: {
      ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
      ...(d.badge !== undefined ? { badge: d.badge } : {}),
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.body !== undefined ? { body: d.body } : {}),
      ...(d.audience !== undefined
        ? { audience: AnnouncementAudience[d.audience] }
        : {}),
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "ADMIN_ANNOUNCEMENT_UPDATED",
    targetType: "SiteAnnouncement",
    targetId: updated.id,
    metadata: { isActive: updated.isActive, audience: updated.audience },
  });

  revalidatePath("/");
  revalidatePath("/panel");
  revalidatePath("/servis");
  revalidatePath("/admin");

  return NextResponse.json({ announcement: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const { id } = await context.params;
  await prisma.siteAnnouncement.delete({ where: { id } });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "ADMIN_ANNOUNCEMENT_DELETED",
    targetType: "SiteAnnouncement",
    targetId: id,
  });

  revalidatePath("/");
  revalidatePath("/panel");
  revalidatePath("/servis");
  revalidatePath("/admin");

  return NextResponse.json({ ok: true });
}
