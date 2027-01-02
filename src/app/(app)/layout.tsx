import React from "react";
import { UserRole } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { getActiveAnnouncementForAudience } from "@/lib/announcements";
import { prisma } from "@/lib/prisma";
import { AnnouncementBannerModal } from "@/components/layout/AnnouncementBannerModal";
import { EmailVerificationBanner } from "@/components/auth/EmailVerificationBanner";
import {
  AppShell,
  type OwnerNotificationItem,
} from "@/components/layout/AppShell";

export default async function AppSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser([UserRole.OWNER, UserRole.PLATFORM_ADMIN]);

  const [repliedMessages, repliedReviews, activeAnnouncement] = await Promise.all([
    prisma.serviceMessage.findMany({
      where: {
        senderUserId: user.id,
        serviceReply: { not: null },
      },
      orderBy: { repliedAt: "desc" },
      take: 10,
      select: {
        id: true,
        subject: true,
        body: true,
        serviceReply: true,
        repliedAt: true,
        ownerReadAt: true,
        serviceCenter: { select: { name: true } },
      },
    }),
    prisma.serviceReview.findMany({
      where: {
        authorUserId: user.id,
        serviceReply: { not: null },
      },
      orderBy: { repliedAt: "desc" },
      take: 10,
      select: {
        id: true,
        rating: true,
        comment: true,
        serviceReply: true,
        repliedAt: true,
        ownerReadAt: true,
        serviceCenter: { select: { name: true } },
      },
    }),
    getActiveAnnouncementForAudience("OWNER"),
  ]);

  const notifications: OwnerNotificationItem[] = [
    ...repliedMessages.map((m) => ({
      id: m.id,
      kind: "message" as const,
      serviceName: m.serviceCenter.name,
      title: m.subject,
      customerText: m.body,
      serviceReply: m.serviceReply ?? "",
      repliedAt: (m.repliedAt ?? new Date()).toISOString(),
      isUnread: !m.ownerReadAt,
    })),
    ...repliedReviews.map((r) => ({
      id: r.id,
      kind: "review" as const,
      serviceName: r.serviceCenter.name,
      title: `${r.rating}/5 ★ Değerlendirme`,
      customerText: r.comment,
      serviceReply: r.serviceReply ?? "",
      repliedAt: (r.repliedAt ?? new Date()).toISOString(),
      isUnread: !r.ownerReadAt,
    })),
  ].sort((a, b) => b.repliedAt.localeCompare(a.repliedAt));

  return (
    <AppShell
      user={{
        fullName: user.fullName,
        phone: user.phone,
        email: user.email,
        role: user.role,
      }}
      notifications={notifications}
    >
      {user.email && !user.emailVerifiedAt && (
        <EmailVerificationBanner email={user.email} />
      )}
      {children}
      <AnnouncementBannerModal announcement={activeAnnouncement} />
    </AppShell>
  );
}
