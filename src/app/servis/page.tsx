import Link from "next/link";

export const dynamic = "force-dynamic";
import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  ConsentScope,
  ConsentStatus,
  ProApprovalStatus,
  ServiceTier,
  UserRole,
} from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAnonymizedServiceReport } from "@/lib/service-analytics";
import {
  isServiceProActive,
  listActiveZeroKnowledgeSessions,
} from "@/lib/work-order-access";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { ServiceWorkOrderTerminal } from "@/components/service/ServiceWorkOrderTerminal";
import { ServiceAnalyticsPanel } from "@/components/service/ServiceAnalyticsPanel";
import { RecallManagerPanel } from "@/components/service/RecallManagerPanel";
import { ProBenefitsBanner } from "@/components/service/ProBenefitsBanner";
import { ProGrowthStudioPanel } from "@/components/service/ProGrowthStudioPanel";
import { ServicePendingAlertBar } from "@/components/service/ServicePendingAlertBar";
import { ServiceProfileEditCard } from "@/components/service/ServiceProfileEditCard";
import { formatTrPhoneDisplay } from "@/lib/phone";
import { CountUp } from "@/components/bits/CountUp";
import { ShinyText } from "@/components/bits/ShinyText";
import {
  buildAdvisorWhatsAppUrl,
  getAdvisorDisplayPhone,
} from "@/lib/whatsapp-advisor";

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
    recallRows,
    recallRecords,
    campaigns,
    messages,
    reviews,
    allInsurances,
    partnerLinks,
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
          take: 10,
          select: {
            id: true,
            reason: true,
            channel: true,
            status: true,
            sentAt: true,
            vehicle: { select: { brand: true, model: true, year: true } },
          },
        })
      : Promise.resolve([]),
    serviceCenter && isPro
      ? prisma.maintenanceRecord.findMany({
          where: { serviceCenterId: serviceCenter.id },
          orderBy: { performedAt: "desc" },
          take: 25,
          select: {
            id: true,
            title: true,
            kmAtService: true,
            performedAt: true,
            vehicle: {
              select: {
                brand: true,
                model: true,
                year: true,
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
  ]);

  const partnerSet = new Set(partnerLinks.map((p) => p.insuranceCompanyId));
  const maskName = (n: string) => {
    const parts = n.trim().split(/\s+/);
    return parts.length <= 1
      ? parts[0] || "Kullanıcı"
      : `${parts[0]} ${parts[parts.length - 1][0]}.`;
  };

  const eligibleRecallRecords = recallRecords
    .filter((r) => r.vehicle.consents.length > 0)
    .map((r) => ({
      maintenanceRecordId: r.id,
      title: r.title,
      kmAtService: r.kmAtService,
      performedAt: r.performedAt.toISOString(),
      vehicleLabel: `${r.vehicle.year} ${r.vehicle.brand} ${r.vehicle.model}`,
    }));

  const initialRecalls = recallRows.map((rc) => ({
    id: rc.id,
    reason: rc.reason,
    channel: rc.channel,
    status: rc.status,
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

      <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        {isPro && pendingTotal > 0 && (
          <div id="pro-iletisim-uyari">
            <ServicePendingAlertBar
              pendingMessages={pendingMessages}
              pendingReviews={pendingReviews}
            />
          </div>
        )}

        {/* Service Identity Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-navy p-6 text-white shadow-lg sm:p-8">
          <img
            src="/banners/pro-workshop.jpg"
            alt="SERVIQ Servis Terminali"
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/85 to-navy/70" />

          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-digital-green">
                <ShieldCheck className="h-4 w-4" />
                Güvenli Servis Terminali
              </div>
              <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">
                {serviceCenter ? serviceCenter.name : "Servis İşletmesi"}
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Yetkili: <strong className="text-white">{user.fullName}</strong>
                {serviceCenter
                  ? ` • ${serviceCenter.district}, ${serviceCenter.city}`
                  : ""}
              </p>
            </div>

            {serviceCenter && (
              <div className="flex flex-col items-end gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                    serviceCenter.tier === ServiceTier.PRO
                      ? "bg-electric text-white"
                      : "bg-white/15 text-white"
                  }`}
                >
                  {serviceCenter.tier === ServiceTier.PRO ? (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <ShinyText text={`${serviceCenter.tier} PAKET`} />
                    </>
                  ) : (
                    <>
                      <Wrench className="h-3.5 w-3.5" />
                      <span>{serviceCenter.tier} PAKET</span>
                    </>
                  )}
                </span>
                <span className="text-xs font-semibold text-slate-200">
                  {PRO_STATUS_LABELS[serviceCenter.proStatus]}
                  {remainingProDays !== null && activeProEndLabel ? (
                    <>
                      {" "}
                      (<CountUp to={remainingProDays} durationMs={650} /> gün
                      kaldı • Bitiş: {activeProEndLabel})
                    </>
                  ) : null}
                </span>
                {isPro && (
                  <a
                    href={buildAdvisorWhatsAppUrl("pro_renew", serviceCenter.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Danışman: ${getAdvisorDisplayPhone()}`}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-digital-green/60 bg-digital-green/20 px-3 text-xs font-extrabold text-white transition hover:bg-digital-green"
                  >
                    <span>Üyeliği Uzat / Danışman</span>
                    <span className="hidden font-mono text-[10px] text-slate-200 sm:inline">
                      ({getAdvisorDisplayPhone()})
                    </span>
                  </a>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Visual PRO Benefits Strip / Upgrade Banner */}
        {serviceCenter && (
          <ProBenefitsBanner
            isPro={isPro}
            serviceName={serviceCenter.name}
            remainingProDays={remainingProDays}
          />
        )}

        {/* Service Profile & 81-Province Location Editor */}
        {serviceCenter && (
          <ServiceProfileEditCard
            initialName={serviceCenter.name}
            initialCity={serviceCenter.city}
            initialDistrict={serviceCenter.district}
            initialPhone={
              serviceCenter.phone ? formatTrPhoneDisplay(serviceCenter.phone) : ""
            }
            initialAddress={serviceCenter.address ?? ""}
          />
        )}

        {/* Camera / OCR + Active Zero-Knowledge Work Orders + 60s Maintenance */}
        {serviceCenter && (
          <ServiceWorkOrderTerminal
            initialSessions={initialSessions}
            categories={categories}
            serviceName={serviceCenter.name}
            showDevHint={process.env.NODE_ENV !== "production"}
          />
        )}

        {/* Anonymized Service Report (BASIC: Monthly / PRO: Daily-Weekly-Monthly) */}
        {initialReport && <ServiceAnalyticsPanel initialReport={initialReport} />}

        {/* Consented Recall Manager (PRO-only) */}
        {serviceCenter && (
          <RecallManagerPanel
            isProActive={isPro}
            eligibleRecords={eligibleRecallRecords}
            initialRecalls={initialRecalls}
          />
        )}

        {/* PRO Growth Studio: Campaigns, Messages, Review Replies & Insurance */}
        {serviceCenter && (
          <ProGrowthStudioPanel
            isProActive={isPro}
            initialCampaigns={campaigns.map((c) => ({
              id: c.id,
              title: c.title,
              discountBadge: c.discountBadge,
              description: c.description,
              validUntil: c.validUntil?.toISOString() ?? null,
              isActive: c.isActive,
            }))}
            initialMessages={messages.map((m) => ({
              id: m.id,
              senderLabel: maskName(m.sender.fullName),
              subject: m.subject,
              body: m.body,
              serviceReply: m.serviceReply,
              createdAt: m.createdAt.toISOString(),
            }))}
            initialReviews={reviews.map((r) => ({
              id: r.id,
              authorLabel: maskName(r.author.fullName),
              rating: r.rating,
              comment: r.comment,
              serviceReply: r.serviceReply,
              createdAt: r.createdAt.toISOString(),
            }))}
            initialInsurances={allInsurances.map((ins) => ({
              id: ins.id,
              name: ins.name,
              code: ins.code,
              enabled: partnerSet.has(ins.id),
            }))}
          />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
