"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  BellRing,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { AnonymizedServiceReport } from "@/lib/service-analytics";
import type { ZeroKnowledgeSessionView } from "@/lib/work-order-access";
import {
  calculateMaintenanceEstimate,
  type MaintenanceReminderCandidate,
  type SentReminderItem,
} from "@/lib/maintenance-reminder";
import { CountUp } from "@/components/bits/CountUp";
import { ShinyText } from "@/components/bits/ShinyText";
import {
  ServicePendingAlertBar,
  type PendingMessageAlert,
  type PendingReviewAlert,
} from "@/components/service/ServicePendingAlertBar";
import { ServiceProfileEditCard } from "@/components/service/ServiceProfileEditCard";
import { ServiceWorkOrderTerminal } from "@/components/service/ServiceWorkOrderTerminal";
import { MaintenanceReminderPanel } from "@/components/service/MaintenanceReminderPanel";
import {
  ProGrowthStudioPanel,
  type InsuranceOptionRow,
  type ProCampaignRow,
  type ProMessageRow,
  type ProReviewRow,
} from "@/components/service/ProGrowthStudioPanel";
import { ServiceAnalyticsPanel } from "@/components/service/ServiceAnalyticsPanel";
import { ProBenefitsBanner } from "@/components/service/ProBenefitsBanner";
import type { CategoryOption } from "@/components/service/QuickMaintenanceForm";

type ServiceSectionId = "work_order" | "reminders" | "messages" | "reports";

interface ServicePortalWorkspaceProps {
  serviceCenter: {
    name: string;
    city: string;
    district: string;
    phone: string;
    address: string;
    tier: "BASIC" | "PRO";
    proStatusLabel: string;
  } | null;
  userFullName: string;
  isPro: boolean;
  remainingProDays: number | null;
  activeProEndLabel: string | null;
  advisorWhatsappUrl: string | null;
  advisorDisplayPhone: string;
  pendingMessages: PendingMessageAlert[];
  pendingReviews: PendingReviewAlert[];
  initialSessions: ZeroKnowledgeSessionView[];
  categories: CategoryOption[];
  initialReport: AnonymizedServiceReport | null;
  reminderCandidates: MaintenanceReminderCandidate[];
  initialReminders: SentReminderItem[];
  campaigns: ProCampaignRow[];
  messages: ProMessageRow[];
  reviews: ProReviewRow[];
  insurances: InsuranceOptionRow[];
  showDevHint: boolean;
}

export function ServicePortalWorkspace({
  serviceCenter,
  userFullName,
  isPro,
  remainingProDays,
  activeProEndLabel,
  advisorWhatsappUrl,
  advisorDisplayPhone,
  pendingMessages,
  pendingReviews,
  initialSessions,
  categories,
  initialReport,
  reminderCandidates,
  initialReminders,
  campaigns,
  messages,
  reviews,
  insurances,
  showDevHint,
}: ServicePortalWorkspaceProps) {
  const [activeSection, setActiveSection] =
    useState<ServiceSectionId>("work_order");

  const pendingTotal = pendingMessages.length + pendingReviews.length;

  const upcomingCount = useMemo(() => {
    if (!isPro) return 0;
    return reminderCandidates.filter(
      (c) =>
        calculateMaintenanceEstimate({
          performedAt: c.performedAt,
          kmAtService: c.kmAtService,
          previousPerformedAt: c.previousPerformedAt,
          previousKm: c.previousKm,
        }).isUpcoming
    ).length;
  }, [isPro, reminderCandidates]);

  const navButtons: Array<{
    id: ServiceSectionId;
    label: string;
    hint: string;
    tags?: string[];
    icon: React.ComponentType<{ className?: string }>;
    badgeCount: number;
    badgeTone: "red" | "amber";
  }> = [
    {
      id: "work_order",
      label: "Yeni Araç Bakım İşlemi",
      hint: "Şase / plaka okut ve işlem gir",
      icon: Wrench,
      badgeCount: initialSessions.length,
      badgeTone: "amber",
    },
    {
      id: "reminders",
      label: "Bakım Hatırlatma",
      hint: "Yaklaşan bakımlar & WhatsApp",
      icon: BellRing,
      badgeCount: upcomingCount,
      badgeTone: "amber",
    },
    {
      id: "messages",
      label: "Müşteri & Vitrin",
      hint: "Müşteri iletişimi ve vitrin yönetimi",
      tags: ["Mesaj", "Yorum", "Kampanya", "Sigorta"],
      icon: MessageSquare,
      badgeCount: pendingTotal,
      badgeTone: "red",
    },
    {
      id: "reports",
      label: "Servis Raporları",
      hint: "İşlem & marka yoğunluğu",
      icon: BarChart3,
      badgeCount: 0,
      badgeTone: "amber",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Fixed Pending Messages / Reviews Alert Bar */}
      {isPro && pendingTotal > 0 && (
        <div id="pro-iletisim-uyari">
          <ServicePendingAlertBar
            pendingMessages={pendingMessages}
            pendingReviews={pendingReviews}
          />
        </div>
      )}

      {/* Compact Service Identity Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-navy p-5 text-white shadow-lg sm:p-6">
        <img
          src="/banners/pro-workshop.jpg"
          alt="SERVIQ Servis Terminali"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/85 to-navy/70" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-digital-green">
              <ShieldCheck className="h-3.5 w-3.5" />
              Güvenli Servis Terminali
            </div>
            <h1 className="mt-2 truncate text-xl font-extrabold sm:text-2xl">
              {serviceCenter ? serviceCenter.name : "Servis İşletmesi"}
            </h1>
            <p className="mt-0.5 truncate text-xs text-slate-300 sm:text-sm">
              Yetkili: <strong className="text-white">{userFullName}</strong>
              {serviceCenter
                ? ` • ${serviceCenter.district}, ${serviceCenter.city}`
                : ""}
            </p>
          </div>

          {serviceCenter && (
            <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                  serviceCenter.tier === "PRO"
                    ? "bg-electric text-white"
                    : "bg-white/15 text-white"
                }`}
              >
                {serviceCenter.tier === "PRO" ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <ShinyText text="PRO PAKET" />
                  </>
                ) : (
                  <>
                    <Wrench className="h-3.5 w-3.5" />
                    <span>BASIC PAKET</span>
                  </>
                )}
              </span>

              <span className="text-xs font-semibold text-slate-200">
                {serviceCenter.proStatusLabel}
                {remainingProDays !== null && activeProEndLabel ? (
                  <>
                    {" "}
                    (<CountUp to={remainingProDays} durationMs={650} /> gün
                    kaldı)
                  </>
                ) : null}
              </span>

              {isPro && advisorWhatsappUrl && (
                <a
                  href={advisorWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Danışman: ${advisorDisplayPhone}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-digital-green/60 bg-digital-green/20 px-3 text-xs font-extrabold text-white transition hover:bg-digital-green"
                >
                  <span>Üyeliği Uzat / Danışman</span>
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Large Mechanic-Friendly 4-Button Navigation */}
      <nav
        aria-label="Servis işlem menüsü"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {navButtons.map((btn) => {
          const Icon = btn.icon;
          const isActive = activeSection === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setActiveSection(btn.id)}
              aria-pressed={isActive}
              className={`relative flex min-h-[88px] flex-col justify-between rounded-2xl border-2 p-4 text-left transition sm:min-h-[96px] ${
                isActive
                  ? "border-electric bg-electric text-white shadow-md"
                  : "border-slate-200 bg-white text-navy hover:border-electric"
              }`}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-electric/10 text-electric"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>

                {btn.badgeCount > 0 && (
                  <span
                    className={`inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-xs font-extrabold ${
                      btn.badgeTone === "red"
                        ? "bg-[#EF4444] text-white"
                        : isActive
                          ? "bg-white text-electric"
                          : "bg-amber-warn text-white"
                    }`}
                  >
                    {btn.badgeCount}
                  </span>
                )}
              </div>

              <div className="mt-2.5">
                <p className="text-sm font-extrabold leading-tight sm:text-[15px]">
                  {btn.label}
                </p>
                {btn.tags ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {btn.tags.map((tag) => (
                      <span
                        key={tag}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p
                    className={`mt-0.5 truncate text-[11px] font-medium ${
                      isActive ? "text-white/85" : "text-slate-muted"
                    }`}
                  >
                    {btn.hint}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </nav>

      {/* Active Section View (Single Focused Screen) */}
      {serviceCenter && activeSection === "work_order" && (
        <ServiceWorkOrderTerminal
          initialSessions={initialSessions}
          categories={categories}
          serviceName={serviceCenter.name}
          showDevHint={showDevHint}
        />
      )}

      {serviceCenter && activeSection === "reminders" && (
        <MaintenanceReminderPanel
          isProActive={isPro}
          eligibleRecords={reminderCandidates}
          initialReminders={initialReminders}
        />
      )}

      {serviceCenter && activeSection === "messages" && (
        <ProGrowthStudioPanel
          isProActive={isPro}
          initialCampaigns={campaigns}
          initialMessages={messages}
          initialReviews={reviews}
          initialInsurances={insurances}
        />
      )}

      {activeSection === "reports" && initialReport && (
        <ServiceAnalyticsPanel initialReport={initialReport} />
      )}

      {/* Collapsible Profile & Location Editor + Non-intrusive Basic Upgrade Card */}
      {serviceCenter && (
        <ServiceProfileEditCard
          initialName={serviceCenter.name}
          initialCity={serviceCenter.city}
          initialDistrict={serviceCenter.district}
          initialPhone={serviceCenter.phone}
          initialAddress={serviceCenter.address}
        />
      )}

      {serviceCenter && !isPro && (
        <ProBenefitsBanner
          isPro={isPro}
          serviceName={serviceCenter.name}
          remainingProDays={remainingProDays}
        />
      )}
    </div>
  );
}
