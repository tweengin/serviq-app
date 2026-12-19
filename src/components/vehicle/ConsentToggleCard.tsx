"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Megaphone, ShieldCheck, ShieldOff } from "lucide-react";

type ConsentScopeKey =
  | "SERVICE_HISTORY_READ"
  | "RECALL_CONTACT"
  | "MARKETING_OPT_IN";

interface ConsentToggleCardProps {
  vehicleId: string;
  initialEnabled: boolean;
  initialRecallEnabled?: boolean;
  initialMarketingEnabled?: boolean;
}

export function ConsentToggleCard({
  vehicleId,
  initialEnabled,
  initialRecallEnabled = false,
  initialMarketingEnabled = false,
}: ConsentToggleCardProps) {
  const router = useRouter();
  const [poolEnabled, setPoolEnabled] = useState(initialEnabled);
  const [recallEnabled, setRecallEnabled] = useState(initialRecallEnabled);
  const [marketingEnabled, setMarketingEnabled] = useState(
    initialMarketingEnabled
  );
  const [busyScope, setBusyScope] = useState<ConsentScopeKey | null>(null);

  async function toggleScope(scope: ConsentScopeKey, currentValue: boolean) {
    const next = !currentValue;
    setBusyScope(scope);
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, enabled: next }),
      });
      if (res.ok) {
        if (scope === "SERVICE_HISTORY_READ") setPoolEnabled(next);
        else if (scope === "RECALL_CONTACT") setRecallEnabled(next);
        else setMarketingEnabled(next);
        router.refresh();
      }
    } finally {
      setBusyScope(null);
    }
  }

  return (
    <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-extrabold uppercase tracking-wider text-slate-muted">
        KVKK &amp; İletişim İzinleri (İYS Uyumlu)
      </p>

      {/* Pool Sharing */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-cloud px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {poolEnabled ? (
            <ShieldCheck className="h-5 w-5 shrink-0 text-digital-green" />
          ) : (
            <ShieldOff className="h-5 w-5 shrink-0 text-slate-muted" />
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold text-navy">
              Pro Servis Geçmiş Paylaşım İzni
            </p>
            <p className="text-xs font-medium text-slate-muted">
              {poolEnabled
                ? "Araç servisteyken yetkili Pro servisler teknik bakım geçmişini görebilir."
                : "Kapalı: Hiçbir servis başka servislerin geçmişini göremez."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => toggleScope("SERVICE_HISTORY_READ", poolEnabled)}
          disabled={busyScope === "SERVICE_HISTORY_READ"}
          className={`min-h-11 shrink-0 rounded-xl px-4 text-xs font-extrabold transition disabled:opacity-60 ${
            poolEnabled
              ? "bg-digital-green/15 text-navy hover:bg-digital-green/25"
              : "bg-slate-200 text-navy hover:bg-slate-300"
          }`}
        >
          {busyScope === "SERVICE_HISTORY_READ"
            ? "Kaydediliyor..."
            : poolEnabled
              ? "Açık (Kapat)"
              : "Kapalı (Aç)"}
        </button>
      </div>

      {/* Service & Recall Notifications */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-cloud px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <BellRing
            className={`h-5 w-5 shrink-0 ${
              recallEnabled ? "text-electric" : "text-slate-muted"
            }`}
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-navy">
              Hizmet ve Geri Çağırma Bildirimleri
            </p>
            <p className="text-xs font-medium text-slate-muted">
              Bakım bitti, yaklaşan bakım hatırlatma ve eksik işlem
              bilgilendirmeleri.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => toggleScope("RECALL_CONTACT", recallEnabled)}
          disabled={busyScope === "RECALL_CONTACT"}
          className={`min-h-11 shrink-0 rounded-xl px-4 text-xs font-extrabold transition disabled:opacity-60 ${
            recallEnabled
              ? "bg-electric/15 text-electric hover:bg-electric/25"
              : "bg-slate-200 text-navy hover:bg-slate-300"
          }`}
        >
          {busyScope === "RECALL_CONTACT"
            ? "Kaydediliyor..."
            : recallEnabled
              ? "Açık (Kapat)"
              : "Kapalı (Aç)"}
        </button>
      </div>

      {/* Marketing & Commercial Messages (IYS — default off) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-cloud px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Megaphone
            className={`h-5 w-5 shrink-0 ${
              marketingEnabled ? "text-amber-warn" : "text-slate-muted"
            }`}
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-navy">
              Kampanya ve Ticari İleti İzni (İYS)
            </p>
            <p className="text-xs font-medium text-slate-muted">
              İndirim kuponu ve tanıtım iletileri — hizmet bildirimlerinden
              bağımsızdır (varsayılan kapalı).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => toggleScope("MARKETING_OPT_IN", marketingEnabled)}
          disabled={busyScope === "MARKETING_OPT_IN"}
          className={`min-h-11 shrink-0 rounded-xl px-4 text-xs font-extrabold transition disabled:opacity-60 ${
            marketingEnabled
              ? "bg-amber-warn/20 text-navy hover:bg-amber-warn/30"
              : "bg-slate-200 text-navy hover:bg-slate-300"
          }`}
        >
          {busyScope === "MARKETING_OPT_IN"
            ? "Kaydediliyor..."
            : marketingEnabled
              ? "Açık (Kapat)"
              : "Kapalı (Aç)"}
        </button>
      </div>
    </div>
  );
}
