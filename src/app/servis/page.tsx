import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import {
  ConsentScope,
  ConsentStatus,
  ProApprovalStatus,
  ServiceTier,
  UserRole,
} from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { getActiveAnnouncementForAudience } from "@/lib/announcements";
import { prisma } from "@/lib/prisma";
import { AnnouncementBannerModal } from "@/components/layout/AnnouncementBannerModal";
import { EmailVerificationBanner } from "@/components/auth/EmailVerificationBanner";
import { getAnonymizedServiceReport } from "@/lib/service-analytics";
import {
  isServiceProActive,
  listActiveZeroKnowledgeSessions,
} from "@/lib/work-order-access";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { ServicePortalWorkspace } from "@/components/service/ServicePortalWorkspace";
import { formatTrPhoneDisplay, normalizeTrPhone } from "@/lib/phone";
import type {
  MaintenanceReminderCandidate,
  SentReminderItem,
} from "@/lib/maintenance-reminder";
import {
  buildAdvisorWhatsAppUrl,
  getAdvisorDisplayPhone,
} from "@/lib/whatsapp-advisor";

export const dynamic = "force-dynamic";

const PRO_STATUS_LABELS: Record<ProApprovalStatus, string> = {
  NONE: "Standart (Basic)",
  TRIAL: "90 Günlük Ücretsiz Deneme",
  PENDING_APPROVAL: "Admin Onayı Bekliyor",
  ACTIVE: "Pro Aktif (Onaylı)",
  EXPIRED: "Deneme Süresi Doldu",
};

function remainingDays(date: Date | null): number | null {
  if (!date) return null;
  const diff = date.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export default async function ServisPortalPage() {
  const user = await requireUser([
    UserRole.SERVICE_ADMIN,
    UserRole.PLATFORM_ADMIN,
  ]);

  const serviceCenter =
    user.serviceCenters[0] ??
    (await prisma.serviceCenter.findFirst({
      orderBy: { createdAt: "asc" },
    }));

  const isPro = serviceCenter ? isServiceProActive(serviceCenter) : false;

  const [
    categories,
    initialSessions,
    initialReport,
    reminderRows,
    reminderSourceRecords,
    campaigns,
    messages,
    reviews,
    allInsurances,
    partnerLinks,
    activeAnnouncement,
    technicians,
  ] = await Promise.all([
    prisma.maintenanceCategory.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        defaultIntervalKm: true,
        allowFreeText: true,
        children: {
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: {
            id: true,
            slug: true,
            name: true,
            defaultIntervalKm: true,
            allowFreeText: true,
          },
        },
      },
    }),
    serviceCenter
      ? listActiveZeroKnowledgeSessions(serviceCenter)
      : Promise.resolve([]),
    serviceCenter
      ? getAnonymizedServiceReport(serviceCenter, "monthly")
      : Promise.resolve(null),
    serviceCenter && isPro
      ? prisma.recallRequest.findMany({
          where: { serviceCenterId: serviceCenter.id },
          orderBy: { createdAt: "desc" },
          take: 20,
          select: {
            id: true,
            reason: true,
            channel: true,
            status: true,
            recommendedDate: true,
            sentAt: true,
            vehicle: { select: { brand: true, model: true, year: true } },
          },
        })
      : Promise.resolve([]),
    serviceCenter && isPro
      ? prisma.maintenanceRecord.findMany({
          where: { serviceCenterId: serviceCenter.id },
          orderBy: [{ performedAt: "desc" }, { kmAtService: "desc" }],
          take: 200,
          select: {
            id: true,
            title: true,
            kmAtService: true,
            performedAt: true,
            vehicle: {
              select: {
                id: true,
                brand: true,
                model: true,
                year: true,
                owner: { select: { phone: true } },
                consents: {
                  where: {
                    serviceCenterId: serviceCenter.id,
                    scope: ConsentScope.RECALL_CONTACT,
                    status: ConsentStatus.ACTIVE,
                  },
                  take: 1,
                  select: { id: true },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
    serviceCenter && isPro
      ? prisma.serviceCampaign.findMany({
          where: { serviceCenterId: serviceCenter.id },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    serviceCenter && isPro
      ? prisma.serviceMessage.findMany({
          where: { serviceCenterId: serviceCenter.id },
          orderBy: { createdAt: "desc" },
          take: 20,
          include: { sender: { select: { fullName: true } } },
        })
      : Promise.resolve([]),
    serviceCenter && isPro
      ? prisma.serviceReview.findMany({
          where: { serviceCenterId: serviceCenter.id },
          orderBy: { createdAt: "desc" },
          take: 20,
          include: { author: { select: { fullName: true } } },
        })
      : Promise.resolve([]),
    prisma.insuranceCompany.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
    }),
    serviceCenter
      ? prisma.serviceInsurancePartner.findMany({
          where: { serviceCenterId: serviceCenter.id },
          select: { insuranceCompanyId: true },
        })
      : Promise.resolve([]),
    getActiveAnnouncementForAudience("SERVICE"),
    serviceCenter && isPro
      ? prisma.serviceTechnician.findMany({
          where: { serviceCenterId: serviceCenter.id, isActive: true },
          orderBy: { createdAt: "asc" },
          select: { id: true, fullName: true, specialty: true },
        })
      : Promise.resolve([]),
  ]);

  const partnerSet = new Set(partnerLinks.map((p) => p.insuranceCompanyId));
  const maskName = (n: string) => {
    const parts = n.trim().split(/\s+/);
    return parts.length <= 1
      ? parts[0] || "Kullanıcı"
      : `${parts[0]} ${parts[parts.length - 1][0]}.`;
  };

  // Group consented vehicle maintenance records to build smart averages (never expose phone/VIN/plate)
  type SourceRecord = (typeof reminderSourceRecords)[number];
  const recordsByVehicle = new Map<string, SourceRecord[]>();
  for (const r of reminderSourceRecords) {
    if (r.vehicle.consents.length === 0) continue;
    const list = recordsByVehicle.get(r.vehicle.id);
    if (list) {
      list.push(r);
    } else {
      recordsByVehicle.set(r.vehicle.id, [r]);
    }
  }

  const reminderCandidates: MaintenanceReminderCandidate[] = [];
  for (const list of recordsByVehicle.values()) {
    const latest = list[0];
    const previous = list[1] ?? null;
    reminderCandidates.push({
      maintenanceRecordId: latest.id,
      vehicleId: latest.vehicle.id,
      vehicleLabel: `${latest.vehicle.year} ${latest.vehicle.brand} ${latest.vehicle.model}`,
      title: latest.title,
      kmAtService: latest.kmAtService,
      performedAt: latest.performedAt.toISOString(),
      previousKm: previous ? previous.kmAtService : null,
      previousPerformedAt: previous ? previous.performedAt.toISOString() : null,
      recordCount: list.length,
      hasCustomerPhone: Boolean(normalizeTrPhone(latest.vehicle.owner?.phone ?? "")),
    });
  }

  const initialReminders: SentReminderItem[] = reminderRows.map((rc) => ({
    id: rc.id,
    reason: rc.reason,
    channel: rc.channel,
    status: rc.status,
    recommendedDate: rc.recommendedDate?.toISOString() ?? null,
    sentAt: rc.sentAt?.toISOString() ?? null,
    vehicleLabel: `${rc.vehicle.year} ${rc.vehicle.brand} ${rc.vehicle.model}`,
  }));

  const activeProEndDate =
    serviceCenter?.proStatus === ProApprovalStatus.TRIAL &&
    serviceCenter.trialEndsAt
      ? serviceCenter.trialEndsAt
      : serviceCenter?.manualProUntil &&
          serviceCenter.manualProUntil.getTime() > Date.now()
        ? serviceCenter.manualProUntil
        : null;

  const remainingProDays = activeProEndDate
    ? remainingDays(activeProEndDate)
    : null;
  const activeProEndLabel = activeProEndDate
    ? new Intl.DateTimeFormat("tr-TR").format(activeProEndDate)
    : null;

  const headerTierBadge = isPro
    ? remainingProDays !== null
      ? `PRO • ${remainingProDays} gün kaldı`
      : serviceCenter?.proStatus === ProApprovalStatus.ACTIVE
        ? "PRO • Aktif"
        : "PRO"
    : serviceCenter?.proStatus === ProApprovalStatus.EXPIRED
      ? "BASIC • Süre doldu"
      : "BASIC";

  const pendingMessages = isPro
    ? messages
        .filter((m) => !m.serviceReply)
        .map((m) => ({
          id: m.id,
          senderLabel: maskName(m.sender.fullName),
          subject: m.subject,
          body: m.body,
          createdAt: m.createdAt.toISOString(),
        }))
    : [];

  const pendingReviews = isPro
    ? reviews
        .filter((r) => !r.serviceReply)
        .map((r) => ({
          id: r.id,
          authorLabel: maskName(r.author.fullName),
          rating: r.rating,
          comment: r.comment,
          createdAt: r.createdAt.toISOString(),
        }))
    : [];

  const pendingTotal = pendingMessages.length + pendingReviews.length;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-cloud text-navy">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            <Link href="/" className="shrink-0">
              <span className="sm:hidden">
                <ServiqLogo variant="dark" size="sm" />
              </span>
              <span className="hidden sm:inline-flex">
                <ServiqLogo variant="dark" size="md" showTagline />
              </span>
            </Link>

            <div className="min-w-0 border-l border-white/15 pl-2.5 sm:pl-3.5">
              <p className="truncate text-xs font-extrabold text-white sm:text-sm">
                {serviceCenter ? serviceCenter.name : user.fullName}
              </p>
              <p className="truncate text-[11px] font-extrabold text-[#FF4D4F]">
                {headerTierBadge}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {pendingTotal > 0 && (
              <a
                href="#pro-iletisim-uyari"
                className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-[#EF4444] px-3 text-xs font-extrabold text-white shadow-sm transition hover:brightness-95"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                </span>
                <span>{pendingTotal}</span>
                <span className="hidden sm:inline">Yanıt Bekliyor</span>
              </a>
            )}
            {user.role === UserRole.PLATFORM_ADMIN && (
              <Link
                href="/admin"
                className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-white/10 px-3 text-xs font-bold text-white transition hover:bg-electric sm:px-4"
              >
                <ShieldAlert className="h-4 w-4" />
                <span className="hidden sm:inline">Admin</span>
              </Link>
            )}
            <Link
              href="/"
              className="hidden min-h-12 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20 sm:inline-flex"
            >
              <ArrowLeft className="h-4 w-4" />
              Ana Sayfa
            </Link>
            <LogoutButton variant="dark" compactOnMobile />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {user.email && !user.emailVerifiedAt && (
          <EmailVerificationBanner email={user.email} />
        )}
        <ServicePortalWorkspace
          serviceCenter={
            serviceCenter
              ? {
                  name: serviceCenter.name,
                  city: serviceCenter.city,
                  district: serviceCenter.district,
                  phone: serviceCenter.phone
                    ? formatTrPhoneDisplay(serviceCenter.phone)
                    : "",
                  address: serviceCenter.address ?? "",
                  tier: serviceCenter.tier === ServiceTier.PRO ? "PRO" : "BASIC",
                  proStatusLabel: PRO_STATUS_LABELS[serviceCenter.proStatus],
                }
              : null
          }
          userFullName={user.fullName}
          isPro={isPro}
          remainingProDays={remainingProDays}
          activeProEndLabel={activeProEndLabel}
          advisorWhatsappUrl={
            serviceCenter
              ? buildAdvisorWhatsAppUrl("pro_renew", serviceCenter.name)
              : null
          }
          advisorDisplayPhone={getAdvisorDisplayPhone()}
          pendingMessages={pendingMessages}
          pendingReviews={pendingReviews}
          initialSessions={initialSessions}
          categories={categories}
          initialReport={initialReport}
          reminderCandidates={reminderCandidates}
          initialReminders={initialReminders}
          campaigns={campaigns.map((c) => ({
            id: c.id,
            title: c.title,
            discountBadge: c.discountBadge,
            description: c.description,
            validUntil: c.validUntil?.toISOString() ?? null,
            isActive: c.isActive,
          }))}
          messages={messages.map((m) => ({
            id: m.id,
            senderLabel: maskName(m.sender.fullName),
            subject: m.subject,
            body: m.body,
            serviceReply: m.serviceReply,
            createdAt: m.createdAt.toISOString(),
          }))}
          reviews={reviews.map((r) => ({
            id: r.id,
            authorLabel: maskName(r.author.fullName),
            rating: r.rating,
            comment: r.comment,
            serviceReply: r.serviceReply,
            createdAt: r.createdAt.toISOString(),
          }))}
          insurances={allInsurances.map((ins) => ({
            id: ins.id,
            name: ins.name,
            code: ins.code,
            enabled: partnerSet.has(ins.id),
          }))}
          initialTechnicians={technicians}
          showDevHint={process.env.NODE_ENV !== "production"}
        />
      </main>

      <AnnouncementBannerModal announcement={activeAnnouncement} />
      <SiteFooter />
    </div>
  );
}
