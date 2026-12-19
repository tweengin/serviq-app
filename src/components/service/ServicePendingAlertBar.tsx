"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  CheckCircle2,
  MessageSquare,
  Send,
  Star,
} from "lucide-react";
import { CountUp } from "@/components/bits/CountUp";

export interface PendingMessageAlert {
  id: string;
  senderLabel: string;
  subject: string;
  body: string;
  createdAt: string;
}

export interface PendingReviewAlert {
  id: string;
  authorLabel: string;
  rating: number;
  comment: string;
  createdAt: string;
}

interface ServicePendingAlertBarProps {
  pendingMessages: PendingMessageAlert[];
  pendingReviews: PendingReviewAlert[];
}

export function ServicePendingAlertBar({
  pendingMessages: initialMessages,
  pendingReviews: initialReviews,
}: ServicePendingAlertBarProps) {
  const router = useRouter();
  const [messages, setMessages] =
    useState<PendingMessageAlert[]>(initialMessages);
  const [reviews, setReviews] = useState<PendingReviewAlert[]>(initialReviews);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalPending = messages.length + reviews.length;
  if (totalPending === 0 && !notice) return null;

  const activeMessage = messages[0] ?? null;
  const activeReview = !activeMessage ? (reviews[0] ?? null) : null;

  async function handleQuickReply(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (text.length < 3) {
      setError("Yanıt en az 3 karakter olmalıdır.");
      return;
    }

    setSending(true);
    setError(null);
    setNotice(null);

    try {
      if (activeMessage) {
        const res = await fetch(`/api/messages/${activeMessage.id}/reply`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reply: text }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Yanıt gönderilemedi.");
          return;
        }
        setMessages((prev) => prev.filter((m) => m.id !== activeMessage.id));
        setNotice(`${activeMessage.senderLabel} müşterisine yanıt iletildi.`);
      } else if (activeReview) {
        const res = await fetch(
          `/api/services/reviews/${activeReview.id}/reply`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reply: text }),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Yorum yanıtı gönderilemedi.");
          return;
        }
        setReviews((prev) => prev.filter((r) => r.id !== activeReview.id));
        setNotice(`${activeReview.authorLabel} yorumuna yanıt yayınlandı.`);
      }

      setDraft("");
      router.refresh();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setSending(false);
    }
  }

  function scrollToStudio() {
    const el = document.getElementById("pro-growth-studio");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <AnimatePresence initial={false}>
      <motion.section
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25 }}
        className="rounded-3xl border border-red-200 bg-white p-5 shadow-sm"
      >
        {totalPending === 0 && notice ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 text-sm font-bold text-navy"
          >
            <span className="inline-flex items-center gap-2 text-digital-green">
              <CheckCircle2 className="h-5 w-5" />
              {notice} Tüm müşteri bildirimleri yanıtlandı!
            </span>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#EF4444] px-3 py-1 text-xs font-extrabold text-white">
                  <span className="h-2 w-2 rounded-full bg-white" />
                  Yanıt Bekleyen Müşteriler (<CountUp to={totalPending} durationMs={500} />)
                </span>

                <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold text-slate-muted">
                  {messages.length > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <MessageSquare className="h-3.5 w-3.5 text-[#EF4444]" />
                      {messages.length} Mesaj
                    </span>
                  )}
                  {reviews.length > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-amber-warn" />
                      {reviews.length} Yorum
                    </span>
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={scrollToStudio}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-cloud px-3 text-xs font-extrabold text-navy transition hover:border-electric hover:text-electric focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
              >
                Tümünü Gör
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>

            {notice && (
              <div
                role="status"
                className="flex min-w-0 items-center gap-2 rounded-xl border border-digital-green/35 bg-digital-green/10 px-3.5 py-2 text-xs font-bold text-navy"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-digital-green" />
                <span className="min-w-0 break-words">{notice}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="min-w-0 break-words rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700"
              >
                {error}
              </div>
            )}

            {activeMessage && (
              <div className="border-t border-slate-100 pt-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 break-words font-extrabold text-navy">
                    {activeMessage.senderLabel} •{" "}
                    <span className="text-electric">
                      {activeMessage.subject}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] font-bold text-[#EF4444]">
                    Yeni Mesaj
                  </span>
                </div>
                <p className="mt-1.5 break-words text-sm font-medium text-slate-700">
                  &ldquo;{activeMessage.body}&rdquo;
                </p>

                <form
                  onSubmit={handleQuickReply}
                  className="mt-3 flex flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Müşteriye hızlı yanıtınızı yazın (fiyat / uygun saat)..."
                    className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-cloud px-3.5 text-sm font-medium text-navy focus:border-electric focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-extrabold text-white transition hover:bg-electric-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {sending ? "Gönderiliyor..." : "Hemen Yanıtla"}
                  </button>
                </form>
              </div>
            )}

            {activeReview && (
              <div className="border-t border-slate-100 pt-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 break-words font-extrabold text-navy">
                    {activeReview.authorLabel} •{" "}
                    <span className="text-amber-warn">
                      {activeReview.rating}/5 ★
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] font-bold text-amber-warn">
                    Yanıt Bekleyen Yorum
                  </span>
                </div>
                <p className="mt-1.5 break-words text-sm font-medium text-slate-700">
                  &ldquo;{activeReview.comment}&rdquo;
                </p>

                <form
                  onSubmit={handleQuickReply}
                  className="mt-3 flex flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Yoruma servis adınıza teşekkür / yanıt yazın..."
                    className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-cloud px-3.5 text-sm font-medium text-navy focus:border-electric focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-navy px-5 text-sm font-extrabold text-white transition hover:bg-navy-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {sending ? "Yayınlanıyor..." : "Hemen Yanıtla"}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </motion.section>
    </AnimatePresence>
  );
}
