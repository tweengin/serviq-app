"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Megaphone,
  Plus,
  Trash2,
} from "lucide-react";

export interface AdminAnnouncementRow {
  id: string;
  badge: string;
  title: string;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  imageUrl: string | null;
  audience: "ALL" | "LANDING" | "OWNER" | "SERVICE";
  isActive: boolean;
  updatedAt: string;
}

const AUDIENCE_LABELS: Record<AdminAnnouncementRow["audience"], string> = {
  ALL: "Tüm Ekranlar",
  LANDING: "Ana Sayfa (Ziyaretçi)",
  OWNER: "Araç Sahibi Paneli",
  SERVICE: "Servis Portalı",
};

const PRESET_VISUALS: Array<{ label: string; url: string; suggestedLink: string }> = [
  {
    label: "90 Gün PRO",
    url: "/campaigns/promo-1-pro-trial.jpg",
    suggestedLink: "/giris?intent=service",
  },
  {
    label: "Kışlık Bakım",
    url: "/campaigns/promo-2-winter-care.jpg",
    suggestedLink: "/servisler",
  },
  {
    label: "Güvenilir Geçmiş",
    url: "/campaigns/promo-3-verified-history.jpg",
    suggestedLink: "/giris?intent=owner",
  },
  {
    label: "Bakım Hatırlatma",
    url: "/showcase/infographic-2-reminder.jpg",
    suggestedLink: "/servis",
  },
  {
    label: "Yakındaki Servisler",
    url: "/showcase/infographic-3-map.jpg",
    suggestedLink: "/servisler",
  },
];

export function AdminAnnouncementManager({
  initialAnnouncements,
}: {
  initialAnnouncements: AdminAnnouncementRow[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<AdminAnnouncementRow[]>(initialAnnouncements);
  const [open, setOpen] = useState(initialAnnouncements.length > 0);
  const [badge, setBadge] = useState("Duyuru");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [audience, setAudience] =
    useState<AdminAnnouncementRow["audience"]>("ALL");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCount = items.filter((a) => a.isActive).length;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          badge,
          title,
          body,
          ctaLabel: ctaLabel.trim() || null,
          ctaUrl: ctaUrl.trim() || null,
          imageUrl: imageUrl.trim() || null,
          audience,
          isActive: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Duyuru oluşturulamadı.");
        return;
      }
      setItems((prev) => [json.announcement, ...prev]);
      setTitle("");
      setBody("");
      setCtaLabel("");
      setCtaUrl("");
      setImageUrl("");
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(item: AdminAnnouncementRow) {
    const next = !item.isActive;
    setItems((prev) =>
      prev.map((a) => (a.id === item.id ? { ...a, isActive: next } : a))
    );
    const res = await fetch(`/api/announcements/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: next }),
    });
    if (!res.ok) {
      setItems((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, isActive: item.isActive } : a))
      );
      return;
    }
    router.refresh();
  }

  async function deleteItem(id: string) {
    const prev = items;
    setItems((cur) => cur.filter((a) => a.id !== id));
    const res = await fetch(`/api/announcements/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setItems(prev);
      return;
    }
    router.refresh();
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-16 w-full items-center justify-between gap-3 px-6 py-4 text-left"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Megaphone className="h-5 w-5 text-electric" />
          <h2 className="text-lg font-extrabold text-navy">
            Duyuru &amp; Reklam Pop-up Yönetimi
          </h2>
          <span className="rounded-full bg-electric/10 px-2.5 py-0.5 text-xs font-extrabold text-electric">
            {activeCount} Aktif / {items.length} Toplam
          </span>
        </div>

        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cloud text-navy">
          {open ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </span>
      </button>

      {open && (
        <div className="space-y-5 border-t border-slate-100 px-6 pb-6 pt-5">
          <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border border-slate-200 bg-cloud p-4">
            <p className="text-xs font-extrabold text-navy">
              Yeni Pop-up Duyuru / Kampanya Yayınla (Mobilde Alt Çekmece Olarak Açılır)
            </p>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {error}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="Rozet (Örn. Duyuru / Kampanya)"
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy"
              />
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Başlık (Örn. Pilot Servislere 90 Gün PRO)"
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy sm:col-span-2"
              />
            </div>

            <textarea
              rows={2}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Kısa ve net açıklama metni..."
              className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm font-medium text-navy"
            />

            <div className="grid gap-3 sm:grid-cols-4">
              <select
                value={audience}
                onChange={(e) =>
                  setAudience(e.target.value as AdminAnnouncementRow["audience"])
                }
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy"
              >
                <option value="ALL">Tüm Ekranlar</option>
                <option value="LANDING">Ana Sayfa (Ziyaretçi)</option>
                <option value="OWNER">Araç Sahibi Paneli</option>
                <option value="SERVICE">Servis Portalı</option>
              </select>

              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Buton Metni (Opsiyonel)"
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy"
              />

              <input
                type="text"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="Link (/giris veya https://...)"
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy"
              />

              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Görsel URL (Opsiyonel)"
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy"
              />
            </div>

            {/* One-Click Preset Visual Picker */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold text-slate-muted">
                  Hazır Görsel Seç (Tek Tıkla URL Doldurur)
                </p>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    className="text-[11px] font-bold text-electric hover:underline"
                  >
                    Görseli Temizle
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {PRESET_VISUALS.map((preset) => {
                  const selected = imageUrl === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setImageUrl(preset.url);
                        if (!ctaUrl.trim()) {
                          setCtaUrl(preset.suggestedLink);
                        }
                      }}
                      className={`group overflow-hidden rounded-xl border-2 bg-white text-left transition ${
                        selected
                          ? "border-electric ring-2 ring-electric/20"
                          : "border-slate-200 hover:border-electric/60"
                      }`}
                    >
                      <div className="aspect-[16/9] w-full overflow-hidden bg-cloud">
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                      </div>
                      <p
                        className={`truncate px-2 py-1.5 text-[11px] font-extrabold ${
                          selected ? "text-electric" : "text-navy"
                        }`}
                      >
                        {preset.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-xs font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {busy ? "Yayınlanıyor..." : "Duyuruyu Yayınla"}
            </button>
          </form>

          {items.length > 0 && (
            <div className="space-y-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-electric/10 px-2 py-0.5 text-[10px] font-extrabold text-electric">
                        {item.badge}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-muted">
                        {AUDIENCE_LABELS[item.audience]}
                      </span>
                      <span className="font-extrabold text-navy">
                        {item.title}
                      </span>
                    </div>
                    <p className="truncate text-slate-muted">{item.body}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleActive(item)}
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 font-extrabold transition ${
                        item.isActive
                          ? "bg-digital-green/15 text-navy"
                          : "bg-slate-200 text-slate-muted"
                      }`}
                    >
                      {item.isActive ? (
                        <>
                          <Eye className="h-3.5 w-3.5 text-digital-green" />
                          Aktif
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Pasif
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      aria-label="Duyuruyu sil"
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-red-200 bg-white text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
