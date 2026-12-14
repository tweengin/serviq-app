"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ShieldOff } from "lucide-react";

interface ConsentToggleCardProps {
  vehicleId: string;
  initialEnabled: boolean;
}

export function ConsentToggleCard({
  vehicleId,
  initialEnabled,
}: ConsentToggleCardProps) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [loading, setLoading] = useState(false);

  async function toggle() {
    const next = !enabled;
    setLoading(true);
    try {
      const res = await fetch(`/api/vehicles/${vehicleId}/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      if (res.ok) {
        setEnabled(next);
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
      <div className="flex items-center gap-3">
        {enabled ? (
          <ShieldCheck className="h-5 w-5 shrink-0 text-digital-green" />
        ) : (
          <ShieldOff className="h-5 w-5 shrink-0 text-slate-muted" />
        )}
        <div>
          <p className="text-sm font-bold text-navy">
            Pro Servis Geçmiş Paylaşım İzni
          </p>
          <p className="text-xs font-medium text-slate-muted">
            {enabled
              ? "Araç servisteyken yetkili Pro servisler aracın tüm bakım geçmişini görebilir."
              : "Kapalı: Hiçbir servis başka servislerin geçmişini göremez."}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={toggle}
        disabled={loading}
        className={`min-h-12 rounded-xl px-4 text-xs font-extrabold transition disabled:opacity-60 ${
          enabled
            ? "bg-digital-green/15 text-navy hover:bg-digital-green/25"
            : "bg-slate-200 text-navy hover:bg-slate-300"
        }`}
      >
        {loading ? "Kaydediliyor..." : enabled ? "İzin Açık (Kapat)" : "İzin Kapalı (Aç)"}
      </button>
    </div>
  );
}
