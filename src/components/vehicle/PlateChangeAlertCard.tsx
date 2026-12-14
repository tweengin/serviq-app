"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, X } from "lucide-react";

interface PlateChangeAlertCardProps {
  proposalId: string;
  vehicleLabel: string;
  currentPlate: string;
  proposedPlate: string;
  serviceName: string;
}

export function PlateChangeAlertCard({
  proposalId,
  vehicleLabel,
  currentPlate,
  proposedPlate,
  serviceName,
}: PlateChangeAlertCardProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<"APPROVE" | "REJECT" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(action: "APPROVE" | "REJECT") {
    setError(null);
    setLoading(action);
    try {
      const res = await fetch(`/api/vehicles/plate-changes/${proposalId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "İşlem tamamlanamadı.");
        return;
      }
      router.refresh();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="rounded-3xl border-2 border-amber-warn bg-amber-warn/10 p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-warn text-white">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1 space-y-1">
          <p className="text-xs font-extrabold uppercase tracking-wider text-navy">
            Plaka Değişikliği Onayı Gerekli
          </p>
          <p className="text-sm font-bold text-navy">
            {serviceName}, {vehicleLabel} aracınızı farklı bir plaka ile okuttu.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-slate-muted line-through">
              {currentPlate}
            </span>
            <span className="text-navy">→</span>
            <span className="rounded-lg bg-navy px-2.5 py-1 font-mono text-white">
              {proposedPlate}
            </span>
          </div>
          {error && <p className="pt-1 text-xs font-bold text-red-700">{error}</p>}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => decide("APPROVE")}
          disabled={loading !== null}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-digital-green px-4 text-sm font-bold text-white transition hover:brightness-95 disabled:opacity-60"
        >
          <Check className="h-4 w-4" />
          {loading === "APPROVE" ? "Onaylanıyor..." : "Yeni Plakayı Onayla"}
        </button>

        <button
          type="button"
          onClick={() => decide("REJECT")}
          disabled={loading !== null}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-navy transition hover:border-red-400 hover:text-red-700 disabled:opacity-60"
        >
          <X className="h-4 w-4" />
          {loading === "REJECT" ? "Reddediliyor..." : "Reddet"}
        </button>
      </div>
    </div>
  );
}
