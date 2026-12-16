"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Lock,
  Megaphone,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Star,
} from "lucide-react";

export interface ProCampaignRow {
  id: string;
  title: string;
  discountBadge: string;
  description: string | null;
  validUntil: string | null;
  isActive: boolean;
}

export interface ProMessageRow {
  id: string;
  senderLabel: string;
  subject: string;
  body: string;
  serviceReply: string | null;
  createdAt: string;
}

export interface ProReviewRow {
  id: string;
  authorLabel: string;
  rating: number;
  comment: string;
  serviceReply: string | null;
  createdAt: string;
}

export interface InsuranceOptionRow {
  id: string;
  name: string;
  code: string;
  enabled: boolean;
}

export function ProGrowthStudioPanel({
  isProActive,
  initialCampaigns,
  initialMessages,
  initialReviews,
  initialInsurances,
}: {
  isProActive: boolean;
  initialCampaigns: ProCampaignRow[];
  initialMessages: ProMessageRow[];
  initialReviews: ProReviewRow[];
  initialInsurances: InsuranceOptionRow[];
}) {
  const router = useRouter();
  const [campaigns, setCampaigns] =
    useState<ProCampaignRow[]>(initialCampaigns);
  const [messages, setMessages] = useState<ProMessageRow[]>(initialMessages);
  const [reviews, setReviews] = useState<ProReviewRow[]>(initialReviews);
  const [insurances, setInsurances] =
    useState<InsuranceOptionRow[]>(initialInsurances);

  const pendingMsgCount = messages.filter((m) => !m.serviceReply).length;
  const pendingRevCount = reviews.filter((r) => !r.serviceReply).length;

  const [tab, setTab] = useState<
    "campaigns" | "messages" | "reviews" | "insurances"
  >(() => {
    if (initialMessages.some((m) => !m.serviceReply)) return "messages";
    if (initialReviews.some((r) => !r.serviceReply)) return "reviews";
    return "campaigns";
  });

  // New campaign state
  const [title, setTitle] = useState("");
  const [discountBadge, setDiscountBadge] = useState("%20 İNDİRİM");
  const [description, setDescription] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Reply drafts
  const [msgReplies, setMsgReplies] = useState<Record<string, string>>({});
  const [revReplies, setRevReplies] = useState<Record<string, string>>({});

  if (!isProActive) {
    return (
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-muted">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-navy">
              PRO Büyüme Stüdyosu (Kampanya • Mesaj • Yorum • Sigorta)
            </h2>
            <p className="text-xs font-medium text-slate-muted">
              Kampanya düzenleme, müşteri mesajlarını yanıtlama, yorumlara cevap
              verme ve anlaşmalı kasko/sigorta rozetleri PRO pakette açılır.
            </p>
          </div>
        </div>
      </section>
    );
  }

  async function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          discountBadge,
          description: description || null,
          validUntil: validUntil || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.campaign) {
        setCampaigns((prev) => [data.campaign, ...prev]);
        setTitle("");
        setDescription("");
        setValidUntil("");
        setFeedback("Kampanya yayınlandı.");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleCampaign(id: string) {
    const res = await fetch(`/api/campaigns/${id}/toggle`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setCampaigns((prev) =>
        prev.map((c) => (c.id === id ? { ...c, isActive: data.isActive } : c))
      );
      router.refresh();
    }
  }

  async function replyMessage(id: string) {
    const text = msgReplies[id]?.trim();
    if (!text) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/messages/${id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply: text }),
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) => (m.id === id ? { ...m, serviceReply: text } : m))
        );
        setMsgReplies((prev) => ({ ...prev, [id]: "" }));
        setFeedback("Müşteri mesajı yanıtlandı.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function replyReview(id: string) {
    const text = revReplies[id]?.trim();
    if (!text) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/services/reviews/${id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply: text }),
      });
      if (res.ok) {
        setReviews((prev) =>
          prev.map((r) => (r.id === id ? { ...r, serviceReply: text } : r))
        );
        setRevReplies((prev) => ({ ...prev, [id]: "" }));
        setFeedback("Yorum yanıtı yayınlandı.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function togglePartner(insId: string, nextEnabled: boolean) {
    const res = await fetch("/api/services/partners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        insuranceCompanyId: insId,
        enabled: nextEnabled,
      }),
    });
    if (res.ok) {
      setInsurances((prev) =>
        prev.map((i) => (i.id === insId ? { ...i, enabled: nextEnabled } : i))
      );
      router.refresh();
    }
  }

  return (
    <section
      id="pro-growth-studio"
      className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-navy">
            PRO Müşteri &amp; Vitrin Yönetimi
          </h2>
          <p className="text-xs font-medium text-slate-muted">
            Kampanya düzenleyin, müşteri mesajlarını yanıtlayın, yorumlara cevap
            verin ve sigorta anlaşmalarınızı seçin.
          </p>
        </div>

        {feedback && (
          <span className="rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
            {feedback}
          </span>
        )}
      </div>

      {/* 4 Large Touch Tabs */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          {
            id: "campaigns" as const,
            label: `Kampanyalar (${campaigns.length})`,
            icon: Megaphone,
            pending: 0,
          },
          {
            id: "messages" as const,
            label: `Mesajlar (${messages.length})`,
            icon: MessageSquare,
            pending: pendingMsgCount,
          },
          {
            id: "reviews" as const,
            label: `Yorumlar (${reviews.length})`,
            icon: Star,
            pending: pendingRevCount,
          },
          {
            id: "insurances" as const,
            label: `Sigorta & Kasko`,
            icon: ShieldCheck,
            pending: 0,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-extrabold transition ${
                active
                  ? "border-electric bg-electric text-white"
                  : t.pending > 0
                    ? "border-red-300 bg-red-50/70 text-navy hover:border-electric"
                    : "border-slate-200 bg-cloud text-navy hover:border-electric"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.label}</span>
              {t.pending > 0 && (
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#EF4444] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  {t.pending}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Campaigns */}
      {tab === "campaigns" && (
        <div className="space-y-4">
          <form
            onSubmit={createCampaign}
            className="grid gap-3 rounded-2xl border border-slate-200 bg-cloud p-4 sm:grid-cols-2"
          >
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Kampanya Başlığı (Örn. Kış Bakımında %20 İndirim)"
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold"
            />
            <input
              type="text"
              required
              value={discountBadge}
              onChange={(e) => setDiscountBadge(e.target.value)}
              placeholder="Rozet (Örn. %20 İNDİRİM)"
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kısa açıklama (Örn. Yağ + filtre + antifriz dahil)"
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-digital-green px-4 text-xs font-extrabold text-white"
              >
                <Plus className="h-4 w-4" />
                Yayınla
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-amber-warn px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      {c.discountBadge}
                    </span>
                    <p className="text-sm font-extrabold text-navy">{c.title}</p>
                  </div>
                  {c.description && (
                    <p className="mt-0.5 text-xs text-slate-muted">
                      {c.description}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleCampaign(c.id)}
                  className={`min-h-10 rounded-xl px-4 text-xs font-extrabold ${
                    c.isActive
                      ? "bg-digital-green/15 text-navy"
                      : "bg-slate-200 text-slate-muted"
                  }`}
                >
                  {c.isActive ? "Yayında (Durdur)" : "Pasif (Yayınla)"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Customer Messages */}
      {tab === "messages" && (
        <div className="space-y-3">
          {messages.length === 0 ? (
            <p className="text-xs font-medium text-slate-muted">
              Henüz müşteri mesajı yok.
            </p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`space-y-2.5 rounded-2xl border p-4 ${
                  m.serviceReply
                    ? "border-slate-200 bg-cloud"
                    : "border-red-200 border-l-4 border-l-[#EF4444] bg-red-50/40"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-electric">
                    {m.senderLabel} • {m.subject}
                  </span>
                  <div className="flex items-center gap-2">
                    {!m.serviceReply && (
                      <span className="rounded-full bg-[#EF4444] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        Yanıt Bekliyor
                      </span>
                    )}
                    <span className="text-[11px] text-slate-muted">
                      {new Date(m.createdAt).toLocaleDateString("tr-TR")}
                    </span>
                  </div>
                </div>
                <p className="text-sm font-medium text-navy">{m.body}</p>

                {m.serviceReply ? (
                  <div className="rounded-xl border-l-2 border-digital-green bg-white px-3.5 py-2 text-xs">
                    <span className="font-bold text-digital-green">
                      Yanıtınız:{" "}
                    </span>
                    {m.serviceReply}
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={msgReplies[m.id] ?? ""}
                      onChange={(e) =>
                        setMsgReplies((p) => ({ ...p, [m.id]: e.target.value }))
                      }
                      placeholder="Müşteriye yanıt yazın..."
                      className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => replyMessage(m.id)}
                      className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-electric px-4 text-xs font-bold text-white"
                    >
                      <Send className="h-4 w-4" />
                      Yanıtla
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Review Replies */}
      {tab === "reviews" && (
        <div className="space-y-3">
          {reviews.length === 0 ? (
            <p className="text-xs font-medium text-slate-muted">
              Henüz değerlendirme yok.
            </p>
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className={`space-y-2.5 rounded-2xl border p-4 ${
                  r.serviceReply
                    ? "border-slate-200 bg-cloud"
                    : "border-red-200 border-l-4 border-l-[#EF4444] bg-red-50/40"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-navy">
                    {r.authorLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    {!r.serviceReply && (
                      <span className="rounded-full bg-[#EF4444] px-2 py-0.5 text-[10px] font-extrabold text-white">
                        Yanıt Bekliyor
                      </span>
                    )}
                    <span className="text-xs font-extrabold text-amber-warn">
                      {r.rating}/5 ★
                    </span>
                  </div>
                </div>
                <p className="text-sm text-navy">{r.comment}</p>
                {r.serviceReply ? (
                  <div className="rounded-xl border-l-2 border-electric bg-white px-3.5 py-2 text-xs">
                    <span className="font-bold text-electric">
                      Servis Yanıtınız:{" "}
                    </span>
                    {r.serviceReply}
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={revReplies[r.id] ?? ""}
                      onChange={(e) =>
                        setRevReplies((p) => ({ ...p, [r.id]: e.target.value }))
                      }
                      placeholder="Yoruma teşekkür / cevap yazın..."
                      className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => replyReview(r.id)}
                      className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-navy px-4 text-xs font-bold text-white"
                    >
                      Yayınla
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Insurance Partners */}
      {tab === "insurances" && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {insurances.map((ins) => (
            <button
              key={ins.id}
              type="button"
              onClick={() => togglePartner(ins.id, !ins.enabled)}
              className={`flex min-h-12 items-center justify-between rounded-2xl border px-4 text-left text-xs font-bold transition ${
                ins.enabled
                  ? "border-digital-green bg-digital-green/10 text-navy"
                  : "border-slate-200 bg-cloud text-slate-muted hover:border-electric"
              }`}
            >
              <span>{ins.name}</span>
              {ins.enabled ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-digital-green" />
              ) : (
                <Plus className="h-4 w-4 shrink-0" />
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
