"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Navigation,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { CountUp } from "@/components/bits/CountUp";

interface ShowcaseSlide {
  id: string;
  topLeftBadge: string;
  topRightBadge: string;
  topRightTone: "green" | "blue" | "navy";
  imageSrc: string;
  imageAlt: string;
  title: string;
  subtitle: string;
  rightChip: string;
  highlightIcon: "calendar" | "bell" | "map";
  highlightTone: "amber" | "blue" | "green";
  highlightLabel: string;
  highlightTitle: string;
  highlightPill: string;
  miniLeftTitle: string;
  miniLeftSub: string;
  miniRightTitle: string;
  miniRightSub: string;
}

const SLIDES: ShowcaseSlide[] = [
  {
    id: "vehicle-identity",
    topLeftBadge: "2022 • Hatchback",
    topRightBadge: "Doğrulandı",
    topRightTone: "green",
    imageSrc: "/showcase/infographic-1-identity.jpg",
    imageAlt: "SERVIQ Doğrulanmış Dijital Araç Kartı",
    title: "Volkswagen Golf",
    subtitle: "34 *** 26",
    rightChip: "Fotoğraf Kanıtlı",
    highlightIcon: "calendar",
    highlightTone: "amber",
    highlightLabel: "Sonraki Bakım",
    highlightTitle: "60.000 km Periyodik Bakım",
    highlightPill: "5.800 km",
    miniLeftTitle: "Yağ & Filtre",
    miniLeftSub: "✓ Kadran Kanıtlı",
    miniRightTitle: "Plaka & Şase Gizli",
    miniRightSub: "✓ AES-256 Şifreli",
  },
  {
    id: "smart-reminder",
    topLeftBadge: "PRO Servis",
    topRightBadge: "Akıllı Takip",
    topRightTone: "blue",
    imageSrc: "/showcase/infographic-2-reminder.jpg",
    imageAlt: "60 Saniyede Bakım ve Akıllı Hatırlatma",
    title: "Otomatik Bakım Hatırlatma",
    subtitle: "12 Ay / 15.000 km • Ortalama KM",
    rightChip: "60 Sn Giriş",
    highlightIcon: "bell",
    highlightTone: "blue",
    highlightLabel: "Hesaplanan Uyarı",
    highlightTitle: "Aylık Ortalama 1.450 km",
    highlightPill: "WhatsApp",
    miniLeftTitle: "Çoklu Kategori",
    miniLeftSub: "✓ Periyodik & Arıza",
    miniRightTitle: "İzinli İletişim",
    miniRightSub: "✓ Tek Tık Davet",
  },
  {
    id: "nearby-map",
    topLeftBadge: "Canlı Harita",
    topRightBadge: "Kota Korumalı",
    topRightTone: "navy",
    imageSrc: "/showcase/infographic-3-map.jpg",
    imageAlt: "Yakınımdaki Üye PRO Servisler ve Rota",
    title: "Doğrulanmış Üye Servis Ağı",
    subtitle: "PRO • Basic • Konumuma Göre Ara",
    rightChip: "81 İl",
    highlightIcon: "map",
    highlightTone: "green",
    highlightLabel: "Yakındaki Noktalar",
    highlightTitle: "Canlı Konum & Anlık Mesafe",
    highlightPill: "Ücretsiz Rota",
    miniLeftTitle: "Yol Tarifi",
    miniLeftSub: "✓ Uygulama İçi / Maps",
    miniRightTitle: "Anlaşmalı Kasko",
    miniRightSub: "✓ Yorum & Mesaj",
  },
];

export function HeroShowcaseSlider() {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const slide = SLIDES[index];
  const effectivePaused = userPaused || hoverPaused || reducedMotion;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  function goTo(nextIndex: number) {
    const normalized = (nextIndex + SLIDES.length) % SLIDES.length;
    setDirection(normalized >= index ? 1 : -1);
    setIndex(normalized);
  }

  function step(delta: number) {
    setDirection(delta >= 0 ? 1 : -1);
    setIndex((prev) => (prev + delta + SLIDES.length) % SLIDES.length);
  }

  useEffect(() => {
    if (effectivePaused) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [effectivePaused]);

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setHoverPaused(true);
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartX.current = null;
    if (startX !== null && endX !== null) {
      const diff = startX - endX;
      if (Math.abs(diff) > 38) {
        step(diff > 0 ? 1 : -1);
      }
    }
    setHoverPaused(false);
  }

  const badgeToneClass =
    slide.topRightTone === "green"
      ? "bg-digital-green text-white"
      : slide.topRightTone === "blue"
        ? "bg-electric text-white"
        : "bg-navy text-white";

  const highlightBoxClass =
    slide.highlightTone === "amber"
      ? "border-amber-warn/35 bg-amber-warn/10"
      : slide.highlightTone === "blue"
        ? "border-electric/25 bg-electric/10"
        : "border-digital-green/35 bg-digital-green/10";

  const highlightPillClass =
    slide.highlightTone === "amber"
      ? "bg-amber-warn text-white"
      : slide.highlightTone === "blue"
        ? "bg-electric text-white"
        : "bg-digital-green text-white";

  return (
    <div
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="serviq-card relative overflow-hidden rounded-[2rem] border border-slate-200/90 bg-white select-none"
    >
      {/* Top Clean White 3D Isometric Infographic Stage */}
      <div className="bg-white">
        {/* Top Badges + Controls */}
        <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-1 sm:px-6">
          <span className="rounded-full border border-slate-200 bg-cloud px-3 py-1 text-xs font-bold text-navy">
            {slide.topLeftBadge}
          </span>

          <div className="flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold shadow-xs ${badgeToneClass}`}
            >
              {slide.topRightTone === "green" ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : slide.topRightTone === "blue" ? (
                <Sparkles className="h-3.5 w-3.5" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              {slide.topRightBadge}
            </span>

            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Önceki kart"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-cloud text-navy transition hover:border-electric hover:text-electric"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Sonraki kart"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-cloud text-navy transition hover:border-electric hover:text-electric"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Seamless White 16:9 Isometric Visual */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-white px-2 sm:px-3">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={slide.id}
              custom={direction}
              initial={reducedMotion ? false : { opacity: 0, x: direction > 0 ? 32 : -32, scale: 0.98 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 1 } : { opacity: 0, x: direction > 0 ? -32 : 32, scale: 0.98 }}
              transition={{ duration: reducedMotion ? 0 : 0.28, ease: "easeOut" }}
              className="flex h-full w-full items-center justify-center"
            >
              <img
                src={slide.imageSrc}
                alt={slide.imageAlt}
                draggable={false}
                className="h-full w-full object-contain [mask-image:radial-gradient(ellipse_90%_88%_at_50%_50%,black_78%,transparent_100%)]"
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Slide Details */}
      <div className="space-y-3.5 border-t border-slate-100 px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={`${slide.id}-meta`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-lg font-extrabold text-navy sm:text-xl">
                  {slide.title}
                </p>
                <p className="truncate text-xs font-semibold text-slate-muted sm:text-sm">
                  {slide.id === "vehicle-identity" ? (
                    <>
                      {slide.subtitle} • <CountUp to={54200} suffix=" km" />
                    </>
                  ) : (
                    slide.subtitle
                  )}
                </p>
              </div>
              <span className="shrink-0 rounded-xl bg-electric/10 px-3 py-1.5 text-xs font-extrabold text-electric">
                {slide.rightChip}
              </span>
            </div>

            <div
              className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 ${highlightBoxClass}`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {slide.highlightIcon === "calendar" ? (
                  <CalendarClock className="h-5 w-5 shrink-0 text-amber-warn" />
                ) : slide.highlightIcon === "bell" ? (
                  <BellRing className="h-5 w-5 shrink-0 text-electric" />
                ) : (
                  <MapPin className="h-5 w-5 shrink-0 text-digital-green" />
                )}
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase text-slate-muted">
                    {slide.highlightLabel}
                  </p>
                  <p className="truncate text-xs font-extrabold text-navy sm:text-sm">
                    {slide.highlightTitle}
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${highlightPillClass}`}
              >
                {slide.id === "vehicle-identity" ? (
                  <CountUp to={5800} suffix=" km" />
                ) : (
                  slide.highlightPill
                )}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-slate-100 bg-cloud px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-navy">
                  {slide.highlightIcon === "map" ? (
                    <Navigation className="h-3.5 w-3.5 text-digital-green" />
                  ) : (
                    <Wrench className="h-3.5 w-3.5 text-electric" />
                  )}
                  {slide.miniLeftTitle}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-digital-green">
                  {slide.miniLeftSub}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-cloud px-3.5 py-2.5">
                <p className="text-xs font-extrabold text-navy">
                  {slide.miniRightTitle}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-electric">
                  {slide.miniRightSub}
                </p>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Bottom Interactive Dots, Pause/Play & Mobile Nav */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2" role="tablist" aria-label="Vitrin slaytları">
            {SLIDES.map((s, idx) => {
              const active = idx === index;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={s.title}
                  onClick={() => goTo(idx)}
                  className={`h-2 rounded-full transition-all focus-visible:ring-2 focus-visible:ring-[#2457E6] ${
                    active
                      ? "w-8 bg-electric"
                      : "w-2.5 bg-slate-200 hover:bg-slate-300"
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {!reducedMotion && (
              <button
                type="button"
                aria-pressed={userPaused}
                aria-label={userPaused ? "Vitrini Oynat" : "Vitrini Durdur"}
                onClick={() => setUserPaused((p) => !p)}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-cloud px-2.5 text-[11px] font-bold text-navy transition hover:border-electric focus-visible:ring-2 focus-visible:ring-[#2457E6]"
              >
                {userPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5 text-digital-green" />
                    <span>Oynat</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5 text-electric" />
                    <span>Durdur</span>
                  </>
                )}
              </button>
            )}
            <div className="flex items-center gap-1.5 sm:hidden">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Önceki kart"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-cloud text-navy focus-visible:ring-2 focus-visible:ring-[#2457E6]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Sonraki kart"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-cloud text-navy focus-visible:ring-2 focus-visible:ring-[#2457E6]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
