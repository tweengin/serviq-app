"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  FileSearch,
  XCircle,
} from "lucide-react";

export interface AdminOwnershipClaimView {
  id: string;
  reason: string;
  status: string;
  vehicleLabel: string;
  currentPlate: string;
  requestedPlate: string;
  requestedVehicleLabel: string | null;
  claimantName: string;
  currentOwnerName: string | null;
  proofPhotoUrl: string;
  note: string | null;
  createdAt: string;
}

const REASON_LABELS: Record<string, string> = {
  UNCLAIMED_PLATE_MISMATCH: "Sahipsiz Araç / Plaka Uyuşmazlığı",
  OWNED_BY_OTHER: "2. El Sahiplik Devri / İtiraz",
  PLATE_COLLISION: "Plaka Devri Çakışması (Yeni Şase)",
};

export function AdminOwnershipClaimsPanel({
  initialClaims,
}: {
  initialClaims: AdminOwnershipClaimView[];
}) {
  const router = useRouter();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  async function resolveClaim(id: string, action: "approve" | "reject") {
    setBusyId(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/ownership-claims/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          resolutionNote: notes[id]?.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({
          type: "error",
          text: data.error ?? "Talep çözümlenemedi.",
        });
        return;
      }
      setMessage({
        type: "ok",
        text:
          action === "approve"
            ? "Talep onaylandı ve denetim kaydı (AuditLog) oluşturuldu."
            : "Talep kesin olarak reddedildi.",
      });
      router.refresh();
    } catch {
      setMessage({ type: "error", text: "Sunucu bağlantı hatası." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSearch className="h-5 w-5 text-electric" />
          <h2 className="text-base font-extrabold text-navy">
            Sahiplik Doğrulama &amp; Devir Talepleri ({initialClaims.length})
          </h2>
        </div>
        <span className="rounded-full bg-cloud px-3 py-1 text-xs font-bold text-slate-muted">
          Belge görüntüleme AuditLog kaydı düşer
        </span>
      </div>

      {message && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
            message.type === "ok"
              ? "border-digital-green/40 bg-digital-green/15 text-navy"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      {initialClaims.length === 0 ? (
        <p className="rounded-2xl border border-slate-100 bg-cloud px-4 py-3 text-xs font-medium text-slate-muted">
          Bekleyen sahiplik veya plaka çakışması talebi bulunmuyor.
        </p>
      ) : (
        <div className="space-y-3">
          {initialClaims.map((claim) => (
            <div
              key={claim.id}
              className="space-y-3 rounded-2xl border border-slate-200 bg-cloud p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-electric/10 px-2.5 py-0.5 text-[11px] font-extrabold text-electric">
                      {REASON_LABELS[claim.reason] ?? claim.reason}
                    </span>
                    {claim.status === "DISPUTED_BY_OWNER" && (
                      <span className="rounded-full bg-amber-warn/20 px-2.5 py-0.5 text-[11px] font-extrabold text-navy">
                        Satıcı Reddetti
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-extrabold text-navy">
                    Mevcut Araç: {claim.vehicleLabel} ({claim.currentPlate})
                  </p>
                  {claim.requestedVehicleLabel && (
                    <p className="text-xs font-bold text-electric">
                      Yeni Araç: {claim.requestedVehicleLabel}
                    </p>
                  )}
                  <p className="text-xs font-medium text-slate-muted">
                    Talep Eden: <strong className="text-navy">{claim.claimantName}</strong>
                    {claim.currentOwnerName
                      ? ` • Mevcut Sahip: ${claim.currentOwnerName}`
                      : " • Sahipsiz"}
                    {" • "}Talep Plaka:{" "}
                    <span className="font-mono font-bold text-navy">
                      {claim.requestedPlate}
                    </span>
                  </p>
                  {claim.note && (
                    <p className="text-xs font-semibold text-navy">
                      Not: {claim.note}
                    </p>
                  )}
                </div>

                <a
                  href={claim.proofPhotoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-electric hover:border-electric"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Ruhsat / Belge Gör
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={notes[claim.id] ?? ""}
                  onChange={(e) =>
                    setNotes((prev) => ({
                      ...prev,
                      [claim.id]: e.target.value,
                    }))
                  }
                  placeholder="Çözüm notu (opsiyonel)..."
                  className="min-h-10 min-w-[200px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-navy focus:border-electric focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busyId === claim.id}
                  onClick={() => resolveClaim(claim.id, "approve")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-digital-green px-4 text-xs font-extrabold text-white transition hover:brightness-95 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Onayla
                </button>
                <button
                  type="button"
                  disabled={busyId === claim.id}
                  onClick={() => resolveClaim(claim.id, "reject")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-extrabold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" />
                  Reddet
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
