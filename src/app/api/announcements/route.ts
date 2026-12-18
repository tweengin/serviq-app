import { NextResponse } from "next/server";
import { AnnouncementAudience, UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { getActiveAnnouncementForAudience } from "@/lib/announcements";
import { prisma } from "@/lib/prisma";

function isSafeLinkUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  return /^https?:\/\/.+/i.test(url);
}

const createAnnouncementSchema = z.object({
  badge: z.string().trim().min(1).max(32).default("Duyuru"),
  title: z.string().trim().min(3, "Başlık en az 3 karakter olmalıdır.").max(120),
  body: z.string().trim().min(5, "Açıklama en az 5 karakter olmalıdır.").max(400),
  ctaLabel: z.string().trim().max(40).optional().nullable(),
  ctaUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine((v) => !v || isSafeLinkUrl(v), {
      message: "Bağlantı yalnızca / veya http(s):// ile başlamalıdır.",
    }),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine((v) => !v || isSafeLinkUrl(v), {
      message: "Görsel URL yalnızca / veya http(s):// ile başlamalıdır.",
    }),
  audience: z
    .enum(["ALL", "LANDING", "OWNER", "SERVICE"])
    .default("ALL"),
  isActive: z.boolean().default(true),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawAudience = searchParams.get("audience");
  const audience =
    rawAudience === "OWNER" || rawAudience === "SERVICE"
      ? rawAudience
      : "LANDING";

  const announcement = await getActiveAnnouncementForAudience(audience);
  return NextResponse.json({ announcement });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createAnnouncementSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz duyuru verisi." },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const created = await prisma.siteAnnouncement.create({
    data: {
      badge: d.badge,
      title: d.title,
      body: d.body,
      ctaLabel: d.ctaLabel || null,
      ctaUrl: d.ctaUrl || null,
      imageUrl: d.imageUrl || null,
      audience: AnnouncementAudience[d.audience],
      isActive: d.isActive,
    },
  });

  await writeAuditLog({
    actorUserId: user.id,
    actorRole: user.role,
    action: "ADMIN_ANNOUNCEMENT_CREATED",
    targetType: "SiteAnnouncement",
    targetId: created.id,
    metadata: { title: created.title, audience: created.audience },
  });

  revalidatePath("/");
  revalidatePath("/panel");
  revalidatePath("/servis");
  revalidatePath("/admin");

  return NextResponse.json({ announcement: created }, { status: 201 });
}
