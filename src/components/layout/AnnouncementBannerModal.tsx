"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Megaphone, X } from "lucide-react";
import type { PublicAnnouncement } from "@/lib/announcements";

export function AnnouncementBannerModal({
  announcement,
}: {
  announcement: PublicAnnouncement | null;
}) {
  const [visible, setVisible] = useState(false);

  const dismissKey = announcement
    ? `serviq_dismissed_ann_${announcement.id}_${announcement.updatedAt}`
    : "";

  useEffect(() => {
    if (!announcement) return;
    try {
      if (window.localStorage.getItem(dismissKey) === "1") {
        return;
      }
    } catch {
      // Ignore storage restrictions
    }

    const timer = window.setTimeout(() => {
      setVisible(true);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [announcement, dismissKey]);

  function dismiss(remember: boolean) {
    setVisible(false);
    if (!remember || !dismissKey) return;
    try {
      window.localStorage.setItem(dismissKey, "1");
    } catch {
      // Ignore storage restrictions
    }
  }

  if (!announcement) return null;

  const isExternalCta = Boolean(
    announcement.ctaUrl && /^https?:\/\//i.test(announcement.ctaUrl)
  );

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          role="dialog"
          aria-label={announcement.title}
          initial={{ opacity: 0, y: 28, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed inset-x-3 bottom-20 z-40 overflow-hidden rounded-3xl border border-electric/50 bg-navy text-white shadow-[0_24px_60px_-12px_rgba(16,26,43,0.65)] md:inset-x-auto md:bottom-24 md:right-5 md:w-[380px]"
        >
          {/* Optional Image Strip */}
          {announcement.imageUrl && (
            <div className="relative h-32 w-full overflow-hidden border-b border-white/10 bg-white">
              <img
                src={announcement.imageUrl}
                alt={announcement.title}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div className="space-y-3 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-digital-green/40 bg-digital-green/20 px-3 py-1 text-xs font-extrabold text-digital-green">
                <Megaphone className="h-3.5 w-3.5" />
                {announcement.badge}
              </span>

              <button
                type="button"
                onClick={() => dismiss(true)}
                aria-label="Duyuruyu kapat"
                className="-mr-1 -mt-1 inline-flex min-h-12 min-w-12 items-center justify-center rounded-2xl text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <h3 className="text-base font-extrabold leading-snug text-white">
                {announcement.title}
              </h3>
              <p className="mt-1 text-xs font-medium leading-relaxed text-slate-300 sm:text-sm">
                {announcement.body}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {announcement.ctaLabel && announcement.ctaUrl ? (
                isExternalCta ? (
                  <a
                    href={announcement.ctaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => dismiss(true)}
                    className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-electric px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-electric-dark"
                  >
                    {announcement.ctaLabel}
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                ) : (
                  <Link
                    href={announcement.ctaUrl}
                    onClick={() => dismiss(true)}
                    className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-electric px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-electric-dark"
                  >
                    {announcement.ctaLabel}
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                )
              ) : null}

              <button
                type="button"
                onClick={() => dismiss(true)}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-bold text-slate-200 transition hover:bg-white/20 hover:text-white"
              >
                Tekrar Gösterme
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
