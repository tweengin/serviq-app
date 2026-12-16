"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MessageSquare,
  Star,
} from "lucide-react";
import { CountUp } from "@/components/bits/CountUp";

export interface OwnerMessageRow {
  id: string;
  serviceName: string;
  subject: string;
  body: string;
  serviceReply: string | null;
  repliedAt: string | null;
  ownerReadAt: string | null;
  createdAt: string;
}

export interface OwnerRepliedReviewRow {
  id: string;
  serviceName: string;
  rating: number;
  comment: string;
  serviceReply: string;
  repliedAt: string | null;
  ownerReadAt: string | null;
}

interface OwnerInboxCardProps {
  initialMessages: OwnerMessageRow[];
  initialRepliedReviews: OwnerRepliedReviewRow[];
}

export function OwnerInboxCard({
  initialMessages,
  initialRepliedReviews,
}: OwnerInboxCardProps) {
  const router = useRouter();
  const [locallyReadMsgIds, setLocallyReadMsgIds] = useState<string[]>([]);
  const [locallyReadRevIds, setLocallyReadRevIds] = useState<string[]>([]);
  const [allReadLocally, setAllReadLocally] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const messages = initialMessages.map((m) => ({
    ...m,
    ownerReadAt:
      m.ownerReadAt ??
      (m.serviceReply && (allReadLocally || locallyReadMsgIds.includes(m.id))
        ? "local"
        : null),
  }));

  const reviews = initialRepliedReviews.map((r) => ({
    ...r,
    ownerReadAt:
      r.ownerReadAt ??
      (allReadLocally || locallyReadRevIds.includes(r.id) ? "local" : null),
  }));

  const unreadMessages = messages.filter(
    (m) => Boolean(m.serviceReply) && !m.ownerReadAt
  );
  const unreadReviews = reviews.filter((r) => !r.ownerReadAt);
  const unreadCount = unreadMessages.length + unreadReviews.length;

  useEffect(() => {
    if (unreadCount > 0) {
      setExpanded(true);
    }
  }, [unreadCount]);

  if (messages.length === 0 && reviews.length === 0) {
    return null;
  }

  async function markRead(kind: "message" | "review" | "all", id?: string) {
    const key = id ?? "all";
    setBusyId(key);

    if (kind === "message" && id) {
      setLocallyReadMsgIds((prev) =>
        prev.includes(id) ? prev : [...prev, id]
      );
    } else if (kind === "review" && id) {
      setLocallyReadRevIds((prev) =>
        prev.includes(id) ? prev : [...prev, id]
      );
    } else if (kind === "all") {
      setAllReadLocally(true);
    }

    try {
      await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section
      id="servis-yanitlari"
      className={`serviq-card overflow-hidden rounded-3xl border-2 transition ${
        unreadCount > 0
          ? "border-digital-green bg-gradient-to-br from-[#ECFDF5] via-white to-[#EFF6FF]"
          : "border-slate-200 bg-white"
      }`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          {unreadCount > 0 ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-digital-green px-3 py-1 text-xs font-extrabold text-white shadow-xs">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
              </span>
              Servisiniz Yanıt Verdi! (<CountUp to={unreadCount} durationMs={450} />)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-electric/10 px-3 py-1 text-xs font-extrabold text-electric">
              <MessageSquare className="h-3.5 w-3.5" />
              Servis Mesajlarım &amp; Yanıtları ({messages.length + reviews.length})
            </span>
          )}

          {unreadCount > 0 && (
            <h2 className="text-sm font-extrabold text-navy sm:text-base">
              Servis Yanıtları &amp; Mesajlarım
            </h2>
          )}
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={busyId === "all"}
              onClick={() => markRead("all")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy px-3.5 text-xs font-extrabold text-white transition hover:bg-navy-light disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              Tümünü Okudum
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-navy hover:border-electric"
          >
            {expanded ? (
              <>
                Gizle
                <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                Göster
                <ChevronDown className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-3 p-5">
          {/* Messages sent by owner */}
          {messages.map((m) => {
            const isUnread = Boolean(m.serviceReply) && !m.ownerReadAt;
            return (
              <div
                key={m.id}
                className={`rounded-2xl border p-4 transition ${
                  isUnread
                    ? "border-digital-green bg-white shadow-sm"
                    : "border-slate-200 bg-cloud"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-extrabold text-electric">
                      {m.serviceName}
                    </span>
                    <span className="mx-1.5 text-slate-300">•</span>
                    <span className="text-xs font-extrabold text-navy">
                      {m.subject}
                    </span>
                  </div>

                  {isUnread ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      <BellRing className="h-3 w-3" />
                      Yeni Yanıt!
                    </span>
                  ) : m.serviceReply ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-digital-green/15 px-2.5 py-0.5 text-[11px] font-bold text-navy">
                      <CheckCircle2 className="h-3 w-3 text-digital-green" />
                      Yanıtlandı ✓
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-warn/15 px-2.5 py-0.5 text-[11px] font-bold text-navy">
                      <Clock className="h-3 w-3 text-amber-warn" />
                      Servis Yanıtı Bekleniyor
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-xs font-medium text-slate-muted">
                  Sorunuz: &ldquo;{m.body}&rdquo;
                </p>

                {m.serviceReply && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border-l-4 border-digital-green bg-digital-green/10 px-3.5 py-2.5">
                    <div className="min-w-0 flex-1 text-xs sm:text-sm">
                      <span className="font-extrabold text-digital-green">
                        Servis Yanıtı:{" "}
                      </span>
                      <span className="font-bold text-navy">
                        {m.serviceReply}
                      </span>
                    </div>

                    {isUnread && (
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => markRead("message", m.id)}
                        className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl bg-digital-green px-3.5 text-xs font-extrabold text-white shadow-xs transition hover:brightness-95"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Okudum ✓
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Replied Reviews */}
          {reviews.map((r) => {
            const isUnread = !r.ownerReadAt;
            return (
              <div
                key={r.id}
                className={`rounded-2xl border p-4 transition ${
                  isUnread
                    ? "border-electric bg-white shadow-sm"
                    : "border-slate-200 bg-cloud"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <Star className="h-4 w-4 text-amber-warn" />
                    <span className="font-extrabold text-navy">
                      {r.serviceName}
                    </span>
                    <span className="font-bold text-amber-warn">
                      {r.rating}/5 ★
                    </span>
                  </div>

                  {isUnread ? (
                    <span className="rounded-full bg-electric px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      Yorumunuza Yanıt Geldi
                    </span>
                  ) : (
                    <span className="rounded-full bg-digital-green/15 px-2.5 py-0.5 text-[11px] font-bold text-navy">
                      Okundu ✓
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-xs font-medium text-slate-muted">
                  Yorumunuz: &ldquo;{r.comment}&rdquo;
                </p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-l-4 border-electric bg-electric/10 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1 text-xs sm:text-sm">
                    <span className="font-extrabold text-electric">
                      Servis Yanıtı:{" "}
                    </span>
                    <span className="font-bold text-navy">
                      {r.serviceReply}
                    </span>
                  </div>

                  {isUnread && (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => markRead("review", r.id)}
                      className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl bg-electric px-3.5 text-xs font-extrabold text-white shadow-xs"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Okudum ✓
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          <div className="flex justify-end pt-1">
            <Link
              href="/servisler"
              className="inline-flex min-h-10 items-center gap-1.5 text-xs font-extrabold text-electric hover:underline"
            >
              Servislere Yeni Soru Sor
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
