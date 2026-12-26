"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  XCircle,
} from "lucide-react";

export interface IncomingOwnershipClaimView {
  id: string;
  vehicleLabel: string;
  currentPlate: string;
  requestedPlate: string;
  claimantMaskedName: string;
  proofPhotoUrl: string;
  note: string | null;
  status: string;
  createdAt: string;
}

export interface OutgoingOwnershipClaimView {
  id: string;
  reason: string;
  status: string;
  vehicleLabel: string;
  requestedPlate: string;
  resolutionNote: string | null;
  createdAt: string;
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  PENDING: {
    label: "İnceleniyor",
    className: "bg-amber-warn/15 text-navy",
  },
  DISPUTED_BY_OWNER: {
    label: "Satıcı Reddetti — Admin İncelemesinde",
    className: "bg-electric/15 text-electric",
  },
  APPROVED_BY_OWNER: {
    label: "Devir Onaylandı",
    className: "bg-digital-green/15 text-navy",
  },
  APPROVED_BY_ADMIN: {
    label: "Admin Tarafından Onaylandı",
    className: "bg-digital-green/15 text-navy",
  },
  REJECTED: {
    label: "Reddedildi",
    className: "bg-red-100 text-red-700",
  },
  CANCELLED: {
    label: "İptal Edildi",
    className: "bg-slate-200 text-slate-700",
  },
};

export function OwnershipClaimsCard({
  incoming,
  outgoing,
}: {
  incoming: IncomingOwnershipClaimView[];
  outgoing: OutgoingOwnershipClaimView[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  if (incoming.length === 0 && outgoing.length === 0) {
    return null;
  }

  async function handleResolve(claimId: string, action: "approve" | "reject") {
    setBusyId(claimId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/ownership-claims/${claimId}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error ?? "İşlem gerçekleştirilemedi.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text:
          action === "approve"
            ? "Sahiplik devri onaylandı. Eski izinleriniz iptal edildi ve araç yeni sahibine aktarıldı."
            : "Talep reddedildi ve doğrulama için Süper Admin incelemesine yönlendirildi.",
      });
      router.refresh();
    } catch {
      setFeedback({ type: "error", text: "Sunucu bağlantı hatası." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4">
      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === "ok"
              ? "border-digital-green/40 bg-digital-green/15 text-navy"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-digital-green" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-red-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {incoming.length > 0 && (
        <div className="space-y-3 rounded-3xl border-2 border-amber-warn/50 bg-amber-warn/10 p-5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-warn" />
            <h2 className="text-sm font-extrabold text-navy">
              Gelen Sahiplik Devri Talepleri ({incoming.length})
            </h2>
          </div>

          <div className="space-y-3">
            {incoming.map((claim) => (
              <div
                key={claim.id}
                className="space-y-3 rounded-2xl border border-amber-warn/30 bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-navy">
                      {claim.vehicleLabel} ({claim.currentPlate})
                    </p>
                    <p className="text-xs font-medium text-slate-muted">
                      Talep eden: {claim.claimantMaskedName} • Yeni plaka:{" "}
                      <span className="font-mono font-bold text-navy">
                        {claim.requestedPlate}
                      </span>
                    </p>
                    {claim.note && (
                      <p className="mt-1 text-xs font-semibold text-navy">
                        Not: {claim.note}
                      </p>
                    )}
                  </div>
                  <a
                    href={claim.proofPhotoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-cloud px-3 text-xs font-bold text-electric hover:border-electric"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Belgeyi Gör
                  </a>
                </div>

                {claim.status === "PENDING" ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === claim.id}
                      onClick={() => handleResolve(claim.id, "approve")}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-digital-green px-4 text-xs font-extrabold text-white transition hover:brightness-95 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Aracı Sattım — Devri Onayla
                    </button>
                    <button
                      type="button"
                      disabled={busyId === claim.id}
                      onClick={() => handleResolve(claim.id, "reject")}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-xs font-extrabold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      Reddet (Admin İncelemesine Gönder)
                    </button>
                  </div>
                ) : (
                  <p className="inline-flex items-center gap-1.5 rounded-xl bg-electric/10 px-3 py-1.5 text-xs font-bold text-electric">
                    <Clock className="h-3.5 w-3.5" />
                    Reddedildi — Süper Admin incelemesinde
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {outgoing.length > 0 && (
        <div className="space-y-2.5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-electric" />
            <h2 className="text-sm font-extrabold text-navy">
              Gönderdiğim Sahiplik Doğrulama Talepleri ({outgoing.length})
            </h2>
          </div>

          <div className="space-y-2">
            {outgoing.map((claim) => {
              const badge = STATUS_BADGE[claim.status] ?? {
                label: claim.status,
                className: "bg-slate-200 text-navy",
              };
              return (
                <div
                  key={claim.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-cloud px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-extrabold text-navy">
                      {claim.vehicleLabel} •{" "}
                      <span className="font-mono">{claim.requestedPlate}</span>
                    </p>
                    {claim.resolutionNote && (
                      <p className="mt-0.5 text-[11px] font-medium text-slate-muted">
                        {claim.resolutionNote}
                      </p>
                    )}
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
