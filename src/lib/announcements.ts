import "server-only";
import { AnnouncementAudience } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface PublicAnnouncement {
  id: string;
  badge: string;
  title: string;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  imageUrl: string | null;
  updatedAt: string;
}

export async function getActiveAnnouncementForAudience(
  audience: "LANDING" | "OWNER" | "SERVICE"
): Promise<PublicAnnouncement | null> {
  try {
    const now = new Date();
    const matchAudiences: AnnouncementAudience[] = [
      AnnouncementAudience.ALL,
      AnnouncementAudience[audience],
    ];

    const record = await prisma.siteAnnouncement.findFirst({
      where: {
        isActive: true,
        audience: { in: matchAudiences },
        OR: [{ startsAt: null }, { startsAt: { lte: now } }],
        AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
      },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        badge: true,
        title: true,
        body: true,
        ctaLabel: true,
        ctaUrl: true,
        imageUrl: true,
        updatedAt: true,
      },
    });

    if (!record) return null;

    return {
      id: record.id,
      badge: record.badge,
      title: record.title,
      body: record.body,
      ctaLabel: record.ctaLabel,
      ctaUrl: record.ctaUrl,
      imageUrl: record.imageUrl,
      updatedAt: record.updatedAt.toISOString(),
    };
  } catch {
    return null;
  }
}
