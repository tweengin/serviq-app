"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  History,
  MessageCircle,
  Pause,
  Play,
  ScanLine,
  ShieldCheck,
} from "lucide-react";

interface StoryStep {
  num: string;
  title: string;
  subtitle: string;
  tag: string;
  image: string;
  accentBg: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STORY_STEPS: StoryStep[] = [
  {
    num: "01",
    title: "Kameradan Okut",
    subtitle: "10 saniyede hızlı araç kabulü — şase ve plaka gizli kalır",
    tag: "Serviste Anlık Eşleşme",
    image: "/mascot/step-1.jpg",
    accentBg: "bg-electric text-white",
    icon: ScanLine,
  },
  {
    num: "02",
    title: "Teknik Geçmişi Gör",
    subtitle: "Servise gelen aracın izinli tüm bakım geçmişi tek ekranda",
    tag: "Müşteri Bilgisi Gizli",
    image: "/mascot/step-2.jpg",
    accentBg: "bg-navy text-white",
    icon: History,
  },
  {
    num: "03",
    title: "60 Sn Bakım Gir",
    subtitle:
      "Kadran fotoğrafıyla kaydet, gün sonu marka ve parça raporun hazır",
    tag: "Kadran Kanıtı Zorunlu",
    image: "/mascot/step-3.jpg",
    accentBg: "bg-digital-green text-white",
    icon: ClipboardCheck,
  },
  {
    num: "04",
    title: "WhatsApp ile Gönder",
    subtitle:
      "Servis adınızla dijital onay linki ve otomatik bakım hatırlatması",
    tag: "Tek Tık Müşteri Onayı",
    image: "/mascot/step-4.jpg",
    accentBg: "bg-electric text-white",
    icon: MessageCircle,
  },
];

const AUTO_ADVANCE_MS = 5500;

function StepMicroOverlay({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-md backdrop-blur-sm">
        <div className="flex items-center justify-between text-xs font-extrabold text-navy">
          <span className="inline-flex items-center gap-1.5">
            <ScanLine className="h-4 w-4 text-electric" />
            Plaka / Şase Okuma
          </span>
          <span className="rounded-full bg-digital-green/15 px-2 py-0.5 text-[11px] text-navy">
            Eşleşti ✓
          </span>
        </div>
        <div className="relative h-2 overflow-hidden rounded-full bg-slate-100">
          <motion.div
            className="absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-electric to-digital-green"
            animate={{ x: ["-40%", "140%", "-40%"] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
        <p className="text-[11px] font-semibold text-slate-muted">
          Ham plaka &amp; şase servis cihazında saklanmaz
        </p>
      </div>
    );
  }

  if (stepIndex === 1) {
    return (
      <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-md backdrop-blur-sm">
        <div className="flex items-center justify-between text-xs font-extrabold text-navy">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-digital-green" />
            VW Golf • İzinli Geçmiş
          </span>
          <span className="text-[11px] font-bold text-electric">PRO Açık</span>
        </div>
        {[
          { km: "51.000 km", label: "Klima & Polen Filtresi" },
          { km: "45.100 km", label: "Periyodik Yağ Bakımı" },
        ].map((item, idx) => (
          <motion.div
            key={item.km}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 + idx * 0.15 }}
            className="flex items-center justify-between rounded-xl bg-cloud px-3 py-1.5 text-[11px] font-bold text-navy"
          >
            <span>{item.label}</span>
            <span className="text-digital-green">{item.km} ✓</span>
          </motion.div>
        ))}
      </div>
    );
  }

  if (stepIndex === 2) {
    return (
      <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 shadow-md backdrop-blur-sm">
        <div className="flex items-center justify-between text-xs font-extrabold text-navy">
          <span className="inline-flex items-center gap-1.5">
            <motion.span
              animate={{ scale: [1, 1.18, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="inline-flex"
            >
              <Camera className="h-4 w-4 text-digital-green" />
            </motion.span>
            KM Kadranı Kanıtı
          </span>
          <span className="rounded-full bg-digital-green px-2.5 py-0.5 text-[11px] font-extrabold text-white">
            60 Sn Kayıt
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold text-navy">
          <span className="rounded-lg bg-cloud py-1">Yağ &amp; Filtre</span>
          <span className="rounded-lg bg-electric/10 py-1 text-electric">
            54.200 km
          </span>
          <span className="rounded-lg bg-digital-green/15 py-1">WebP ✓</span>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-1.5 rounded-2xl border border-digital-green/40 bg-white/95 p-3.5 shadow-md backdrop-blur-sm"
    >
      <div className="flex items-center justify-between text-xs font-extrabold text-navy">
        <span className="inline-flex items-center gap-1.5 text-digital-green">
          <MessageCircle className="h-4 w-4" />
          Şentürk Oto Servis
        </span>
        <span className="rounded-full bg-digital-green/15 px-2 py-0.5 text-[10px] font-extrabold text-navy">
          WhatsApp Özeti
        </span>
      </div>
      <p className="text-[11px] font-semibold text-slate-700">
        Aracınızın bakımı tamamlandı. Dijital onay ve hatırlatma izniniz için
        dokunun ✓
      </p>
    </motion.div>
  );
}

export function ProcessStoryAnimation() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [direction, setDirection] = useState(1);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      setReducedMotion(true);
      setIsPlaying(false);
    }
    const onChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
      if (e.matches) setIsPlaying(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    STORY_STEPS.forEach((step) => {
      const img = new window.Image();
      img.src = step.image;
    });
  }, []);

  useEffect(() => {
    if (!isPlaying || reducedMotion) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % STORY_STEPS.length);
    }, AUTO_ADVANCE_MS);

    return () => window.clearInterval(timer);
  }, [isPlaying, reducedMotion, activeIndex]);

  function goToStep(nextIdx: number) {
    const normalized =
      ((nextIdx % STORY_STEPS.length) + STORY_STEPS.length) %
      STORY_STEPS.length;
    setDirection(normalized >= activeIndex ? 1 : -1);
    setActiveIndex(normalized);
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) {
        goToStep(activeIndex + 1);
      } else {
        goToStep(activeIndex - 1);
      }
    }
  }

  const current = STORY_STEPS[activeIndex];
  const CurrentIcon = current.icon;

  return (
    <div className="serviq-card overflow-hidden rounded-[2rem] border border-slate-200/90 bg-white">
      {/* Top Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-cloud/70 px-5 py-4 sm:px-8">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-electric">
            OTO SERVİS &amp; SÜRÜCÜ AĞI
          </span>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-navy sm:text-2xl">
            4 Adımda Dijital Servis Süreci
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={!isPlaying}
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? "Animasyonu Duraklat" : "Animasyonu Oynat"}
            className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-extrabold text-navy transition hover:border-electric focus-visible:ring-2 focus-visible:ring-[#2457E6]"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4 text-electric" />
                <span>Duraklat</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 text-digital-green" />
                <span>Oynat</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => goToStep(activeIndex - 1)}
            aria-label="Önceki adım"
            className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy transition hover:border-electric"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => goToStep(activeIndex + 1)}
            aria-label="Sonraki adım"
            className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy transition hover:border-electric"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Story Progress Bars (Tap to Jump) */}
      <div className="grid grid-cols-4 gap-2 px-5 pt-4 sm:px-8">
        {STORY_STEPS.map((step, idx) => {
          const isPast = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => goToStep(idx)}
              aria-label={`Adım ${step.num}: ${step.title}`}
              className="group py-2 text-left"
            >
              <div className="relative h-2 overflow-hidden rounded-full bg-slate-200">
                {isPast && <div className="h-full w-full bg-electric" />}
                {isCurrent && (
                  <motion.div
                    key={`${activeIndex}-${isPlaying}`}
                    initial={{ scaleX: isPlaying ? 0 : 1 }}
                    animate={{ scaleX: 1 }}
                    transition={
                      isPlaying
                        ? { duration: AUTO_ADVANCE_MS / 1000, ease: "linear" }
                        : { duration: 0.2 }
                    }
                    className="h-full w-full origin-left bg-electric"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Interactive Swipe Stage */}
      <div className="grid items-center gap-6 px-5 py-5 sm:px-8 lg:grid-cols-12 lg:py-7">
        {/* Left/Top: Animated Mascot + Mobile UI Overlay (Swipeable) */}
        <div className="lg:col-span-6">
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative overflow-hidden rounded-3xl border border-[#DCE7F7] bg-[#EEF4FC] p-4 select-none touch-pan-y"
          >
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold shadow-xs ${current.accentBg}`}
              >
                <CurrentIcon className="h-3.5 w-3.5" />
                Adım {current.num}
              </span>
              <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-slate-muted">
                ← Kaydır →
              </span>
            </div>

            <div className="relative mt-2 flex h-64 items-center justify-center sm:h-72">
              <AnimatePresence mode="wait" custom={direction} initial={false}>
                <motion.div
                  key={current.num}
                  custom={direction}
                  initial={{ opacity: 0, x: direction * 36, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: direction * -36, scale: 0.97 }}
                  transition={{ duration: 0.32, ease: "easeOut" }}
                  className="flex h-full w-full items-center justify-center"
                >
                  <motion.img
                    src={current.image}
                    alt={current.title}
                    animate={{ y: [0, -6, 0] }}
                    transition={{
                      duration: 3.4,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    draggable={false}
                    style={{
                      WebkitMaskImage:
                        "radial-gradient(ellipse 70% 74% at 50% 48%, black 52%, transparent 90%)",
                      maskImage:
                        "radial-gradient(ellipse 70% 74% at 50% 48%, black 52%, transparent 90%)",
                    }}
                    className="h-full w-full object-contain"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="relative mt-2">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`overlay-${current.num}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  <StepMicroOverlay stepIndex={activeIndex} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Right/Bottom: 4 Interactive Step Cards (Tap to Inspect) */}
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6 lg:grid-cols-1">
          {STORY_STEPS.map((step, idx) => {
            const Icon = step.icon;
            const active = idx === activeIndex;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => goToStep(idx)}
                className={`flex min-h-[76px] w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-electric bg-electric/5 shadow-sm"
                    : "border-slate-200 bg-white hover:border-electric/50"
                }`}
              >
                <div
                  className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-extrabold ${
                    active ? step.accentBg : "bg-cloud text-navy"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-navy sm:text-base">
                      {step.num}. {step.title}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        active
                          ? "bg-electric text-white"
                          : "bg-cloud text-slate-muted"
                      }`}
                    >
                      {step.tag}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-muted sm:text-sm">
                    {step.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Trust & Join Strip (matching reference footer with SERVIQ's 90-day PRO trial) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-cloud/80 px-5 py-4 sm:px-8">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-navy sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-digital-green" />
            Kolay Kurulum
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-digital-green" />
            Sıfır Donanım Yatırımı
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-digital-green" />
            90 Gün Ücretsiz Pro Deneme
          </span>
        </div>

        <Link
          href="/giris?intent=service"
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-navy px-5 text-xs font-extrabold text-white transition hover:bg-navy-light sm:text-sm"
        >
          Ağa Katıl
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
