"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Award,
  BarChart3,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { ShinyText } from "@/components/bits/ShinyText";
import { buildAdvisorWhatsAppUrl } from "@/lib/whatsapp-advisor";

const MINIMIZE_STORAGE_KEY = "serviq_basic_pro_hint_minimized";

export function ProBenefitsBanner({
  isPro,
  serviceName = "Servisimiz",
}: {
  isPro: boolean;
  serviceName?: string;
  remainingProDays?: number | null;
}) {
  const [minimized, setMinimized] = useState(false);
  const [expandedDetails, setExpandedDetails] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(MINIMIZE_STORAGE_KEY) === "1") {
        setMinimized(true);
      }
    } catch {
      // Ignore storage restriction
    }
  }, []);

  function setMinimizedSafe(next: boolean) {
    setMinimized(next);
    if (next) setExpandedDetails(false);
    try {
      window.localStorage.setItem(MINIMIZE_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Ignore storage restriction
    }
  }

  const features = [
    { icon: History, title: "Tam Ağ Geçmişi", tag: "Tüm araç bakım kayıtları" },
    {
      icon: MessageCircle,
      title: "WhatsApp Onay Linki",
      tag: "Servis adınızla özet",
    },
    {
      icon: BarChart3,
      title: "Günlük / Haftalık Rapor",
      tag: "Marka & parça analizi",
    },
    {
      icon: BellRing,
      title: "İzinli Geri Çağırma",
      tag: "Kampanya & sigorta vitrini",
    },
  ];

  if (isPro) {
    return (
      <section className="serviq-card grid gap-3 rounded-3xl border border-electric/25 bg-white p-4 sm:grid-cols-4">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="flex items-center gap-3 rounded-2xl bg-cloud px-3.5 py-3"
            >
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-digital-green/15 text-digital-green">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate text-xs font-extrabold text-navy">
                  {f.title}
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-digital-green" />
                </p>
                <p className="truncate text-[11px] font-medium text-slate-muted">
                  {f.tag}
                </p>
              </div>
            </div>
          );
        })}
      </section>
    );
  }

  const whatsappUrl = buildAdvisorWhatsAppUrl("basic_upgrade", serviceName);

  if (minimized) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-electric/25 bg-white px-4 py-2.5 shadow-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-electric px-2.5 py-0.5 text-[11px] font-extrabold text-white">
            <Sparkles className="h-3 w-3" />
            <ShinyText text="PRO" />
          </span>
          <p className="truncate text-xs font-bold text-navy">
            PRO ile tüm araç geçmişi, WhatsApp onayı ve kampanyalar açılır
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMinimizedSafe(false);
              setExpandedDetails(true);
            }}
            className="min-h-9 rounded-xl border border-slate-200 bg-cloud px-3 text-xs font-extrabold text-navy hover:border-electric"
          >
            İncele
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-digital-green px-3 text-xs font-extrabold text-white hover:brightness-95"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp&apos;tan Sor
          </a>
        </div>
      </div>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-3xl border border-navy/15 bg-navy p-5 text-white shadow-md sm:p-6">
      <img
        src="/banners/pro-workshop.jpg"
        alt="SERVIQ PRO Avantajları"
        className="absolute inset-0 h-full w-full object-cover opacity-20"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/90 to-electric/45" />

      <div className="relative space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-electric px-3 py-1 text-xs font-extrabold text-white">
              <Sparkles className="h-3.5 w-3.5" />
              <ShinyText text="BASIC HESAP • PRO AVANTAJLARI" />
            </span>
            <h2 className="text-base font-extrabold sm:text-lg">
              İlk 90 Gün Ücretsiz PRO ile Tüm Özellikleri Açın
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setExpandedDetails((e) => !e)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-extrabold text-white transition hover:bg-white/20"
            >
              {expandedDetails ? (
                <>
                  Gizle
                  <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  Avantajları Gör
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-digital-green px-3.5 text-xs font-extrabold text-white shadow-sm transition hover:brightness-95"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Danışmanına Sor
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={() => setMinimizedSafe(true)}
              className="min-h-10 rounded-xl px-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              Daha Sonra
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {expandedDetails && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="grid gap-3 pt-1 sm:grid-cols-2 lg:grid-cols-4">
                {features.map((f) => {
                  const Icon = f.icon;
                  return (
                    <div
                      key={f.title}
                      className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md"
                    >
                      <Icon className="h-5 w-5 text-digital-green" />
                      <p className="mt-2 text-xs font-extrabold text-white">
                        {f.title}
                      </p>
                      <p className="text-[11px] font-medium text-slate-200">
                        {f.tag}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-slate-200">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Award className="h-4 w-4 text-digital-green" />
                  Üst Sıra Servis Vitrini, Kampanya &amp; Anlaşmalı Sigorta
                  Rozetleri dahil
                </span>
                <span className="font-bold text-white">
                  İş emri kullanımınızı etkilemez — dilediğiniz zaman geçiş
                  yapabilirsiniz.
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
