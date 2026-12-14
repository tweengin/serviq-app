"use client";

import React, { useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Lock,
  MessageCircle,
  Send,
} from "lucide-react";

export interface EligibleRecallRecord {
  maintenanceRecordId: string;
  title: string;
  kmAtService: number;
  performedAt: string;
  vehicleLabel: string;
}

export interface SentRecallItem {
  id: string;
  reason: string;
  channel: string;
  status: string;
  sentAt: string | null;
  vehicleLabel: string;
}

const QUICK_REASONS = [
  "Periyodik bakım zamanı yaklaştı",
  "Üretici / servis kontrol kampanyası",
  "Fren & güvenlik ara kontrolü önerisi",
] as const;

export function RecallManagerPanel({
  isProActive,
  eligibleRecords,
  initialRecalls,
}: {
  isProActive: boolean;
  eligibleRecords: EligibleRecallRecord[];
  initialRecalls: SentRecallItem[];
}) {
  const [selectedRecordId, setSelectedRecordId] = useState(
    eligibleRecords[0]?.maintenanceRecordId ?? ""
  );
  const [reason, setReason] = useState<string>(QUICK_REASONS[0]);
  const [recommendedDate, setRecommendedDate] = useState("");
  const [channel, setChannel] = useState<"WHATSAPP" | "SMS" | "IN_APP">(
    "WHATSAPP"
  );
  const [recalls, setRecalls] = useState<SentRecallItem[]>(initialRecalls);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

  if (!isProActive) {
    return (
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-muted">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-navy">
              İzinli Geri Çağırma (PRO Özelliği)
            </h2>
            <p className="text-xs font-medium text-slate-muted">
              RECALL_CONTACT izni vermiş araç sahiplerine geçmiş işlem kaydı
              üzerinden geri çağırma bildirimi yalnızca PRO pakette açıktır.
            </p>
          </div>
        </div>
      </section>
    );
  }

  async function handleSendRecall(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRecordId) return;
    setError(null);
    setWhatsappUrl(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/recalls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maintenanceRecordId: selectedRecordId,
          reason,
          recommendedDate: recommendedDate || null,
          channel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Geri çağırma gönderilemedi.");
        return;
      }

      setRecalls((prev) => [data.recall as SentRecallItem, ...prev]);
      setWhatsappUrl(data.whatsappUrl ?? null);
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-electric" />
          <h2 className="text-lg font-extrabold text-navy">
            İzinli Geri Çağırma (RecallRequest)
          </h2>
        </div>
        <span className="rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
          Yalnızca RECALL_CONTACT İzinli Kayıtlar
        </span>
      </div>

      {eligibleRecords.length === 0 ? (
        <p className="rounded-2xl border border-slate-100 bg-cloud p-4 text-xs font-medium text-slate-muted">
          Şu an geri çağırma izni aktif olan geçmiş servis kaydı bulunmuyor.
        </p>
      ) : (
        <form onSubmit={handleSendRecall} className="space-y-3">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          {whatsappUrl && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-digital-green/40 bg-digital-green/10 p-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-navy">
                <CheckCircle2 className="h-4 w-4 text-digital-green" />
                Geri çağırma kaydı ve AuditLog oluşturuldu.
              </span>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-digital-green px-3.5 text-xs font-extrabold text-white"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp&apos;ta Gönder
              </a>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-navy">
                İzinli Geçmiş İşlem Kaydı (VIN/Plaka Gizli)
              </label>
              <select
                value={selectedRecordId}
                onChange={(e) => setSelectedRecordId(e.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy"
              >
                {eligibleRecords.map((rec) => (
                  <option
                    key={rec.maintenanceRecordId}
                    value={rec.maintenanceRecordId}
                  >
                    {rec.vehicleLabel} — {rec.title} (
                    {rec.kmAtService.toLocaleString("tr-TR")} km)
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-2">
              {QUICK_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`min-h-10 rounded-xl border px-3 text-xs font-bold transition ${
                    reason === r
                      ? "border-electric bg-electric text-white"
                      : "border-slate-200 bg-cloud text-navy"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-navy">
                Geri Çağırma Sebebi
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">
                Önerilen Tarih (Opsiyonel)
              </label>
              <input
                type="date"
                value={recommendedDate}
                onChange={(e) => setRecommendedDate(e.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">Kanal</label>
              <select
                value={channel}
                onChange={(e) =>
                  setChannel(e.target.value as "WHATSAPP" | "SMS" | "IN_APP")
                }
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy"
              >
                <option value="WHATSAPP">WhatsApp</option>
                <option value="SMS">SMS</option>
                <option value="IN_APP">Uygulama İçi</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white transition hover:bg-electric-dark disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? "Gönderiliyor..." : "İzinli Geri Çağırma Gönder"}
          </button>
        </form>
      )}

      {recalls.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-muted">
            Gönderilen Son Bildirimler ({recalls.length})
          </h3>
          {recalls.slice(0, 5).map((rc) => (
            <div
              key={rc.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-cloud px-4 py-2.5 text-xs"
            >
              <div>
                <p className="font-bold text-navy">
                  {rc.vehicleLabel} — {rc.reason}
                </p>
                <p className="text-slate-muted">
                  Kanal: {rc.channel} •{" "}
                  {rc.sentAt
                    ? new Date(rc.sentAt).toLocaleDateString("tr-TR")
                    : "Planlandı"}
                </p>
              </div>
              <span className="rounded-full bg-digital-green/15 px-2.5 py-0.5 font-bold text-navy">
                {rc.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
