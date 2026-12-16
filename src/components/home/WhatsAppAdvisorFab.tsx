"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  MessageCircle,
  Phone,
  Sparkles,
  X,
} from "lucide-react";
import {
  buildAdvisorWhatsAppUrl,
  getAdvisorDisplayPhone,
} from "@/lib/whatsapp-advisor";

const PRO_HIGHLIGHTS = [
  "Servise gelen aracın izinli tüm bakım geçmişini tek ekranda görün",
  "İşlem bitince kendi servis adınızla WhatsApp dijital onay linki gönderin",
  "Kampanya yayınlayın, anlaşmalı sigorta/kasko rozetleriyle üstte çıkın",
  "Müşteri mesajlarını ve 5 yıldızlı yorumları doğrudan yanıtlayın",
  "İlk 90 gün ücretsiz deneyin — donanım veya QR maliyeti yok",
] as const;

export function WhatsAppAdvisorFab() {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"menu" | "pro_info">("menu");

  function handleClose() {
    setOpen(false);
    setView("menu");
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        handleClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const displayPhone = getAdvisorDisplayPhone();

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="mb-3 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 bg-navy px-4 py-3.5 text-white">
              <div className="flex items-center gap-2">
                {view === "pro_info" ? (
                  <button
                    type="button"
                    onClick={() => setView("menu")}
                    aria-label="Geri dön"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white transition hover:bg-white/20"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-digital-green text-white">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                )}
                <div>
                  <p className="text-xs font-extrabold">
                    {view === "pro_info"
                      ? "PRO Paket Avantajları"
                      : "SERVIQ Üyelik Danışmanı"}
                  </p>
                  <p className="text-[11px] font-medium text-slate-300">
                    {view === "pro_info"
                      ? "İlk 90 Gün Ücretsiz Tam Yetki"
                      : "PRO & Basic Paket Bilgisi"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Kapat"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 text-xs">
              <AnimatePresence mode="wait" initial={false}>
                {view === "menu" ? (
                  <motion.div
                    key="menu"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-2.5"
                  >
                    <p className="font-medium text-slate-muted">
                      Servisiniz için uygun paketi inceleyin veya 90 gün ücretsiz
                      PRO kurulumu için WhatsApp&apos;tan yazın:
                    </p>

                    <button
                      type="button"
                      onClick={() => setView("pro_info")}
                      className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border border-electric/35 bg-electric/5 px-3.5 py-2.5 text-left font-extrabold text-navy transition hover:border-electric hover:bg-electric hover:text-white"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="h-4 w-4 shrink-0 text-electric" />
                        PRO Paket Avantajlarını Sor
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </button>

                    <a
                      href={buildAdvisorWhatsAppUrl("basic_upgrade")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-12 items-center justify-between gap-2 rounded-2xl border border-digital-green/40 bg-digital-green/10 px-3.5 py-2.5 font-extrabold text-navy transition hover:bg-digital-green hover:text-white"
                    >
                      <span className="inline-flex items-center gap-2">
                        <MessageCircle className="h-4 w-4 shrink-0 text-digital-green" />
                        90 Gün Ücretsiz Deneme / Kurulum
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0" />
                    </a>

                    <a
                      href={buildAdvisorWhatsAppUrl("landing_info")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-xl bg-cloud px-3 py-2 text-[11px] font-bold text-slate-muted transition hover:text-navy"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-electric" />
                        Danışma Hattı
                      </span>
                      <span className="font-mono text-navy">{displayPhone}</span>
                    </a>
                  </motion.div>
                ) : (
                  <motion.div
                    key="pro_info"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-3"
                  >
                    {/* Advisor Bubble */}
                    <div className="rounded-2xl border border-slate-200 bg-cloud p-3.5">
                      <p className="font-extrabold text-navy">
                        Merhaba! SERVIQ PRO ile servisinizde neler değişir?
                      </p>
                      <ul className="mt-2.5 space-y-2">
                        {PRO_HIGHLIGHTS.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2 font-medium leading-snug text-slate-700"
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-digital-green" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <a
                      href={buildAdvisorWhatsAppUrl("landing_info")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-digital-green px-4 font-extrabold text-white shadow-sm transition hover:brightness-95"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp&apos;tan Danışmana Yaz
                      <ArrowUpRight className="h-4 w-4" />
                    </a>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setView("menu")}
                        className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 px-3 font-bold text-navy hover:border-electric"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Geri
                      </button>

                      <Link
                        href="/giris?intent=service"
                        onClick={handleClose}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-navy px-3 font-extrabold text-white transition hover:bg-navy-light"
                      >
                        90 Gün Ücretsiz Başlat
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => {
          if (open) {
            handleClose();
          } else {
            setOpen(true);
          }
        }}
        aria-label="WhatsApp ile PRO & Basic bilgi al"
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-digital-green px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-digital-green/30 transition hover:brightness-95 active:scale-[0.98]"
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
        </span>
        <MessageCircle className="h-4 w-4 shrink-0" />
        <span className="sm:hidden">PRO Bilgi</span>
        <span className="hidden sm:inline">PRO &amp; Basic Bilgi</span>
      </button>
    </div>
  );
}
