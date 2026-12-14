"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Lock,
  MessageCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { ZeroKnowledgeSessionView } from "@/lib/work-order-access";
import { VehicleHeroCard } from "@/components/vehicle/VehicleHeroCard";
import { CameraOcrScanner } from "@/components/service/CameraOcrScanner";
import {
  QuickMaintenanceForm,
  type CategoryOption,
  type WhatsappShareResult,
} from "@/components/service/QuickMaintenanceForm";

interface ServiceWorkOrderTerminalProps {
  initialSessions: ZeroKnowledgeSessionView[];
  categories: CategoryOption[];
  serviceName: string;
  showDevHint: boolean;
}

export function ServiceWorkOrderTerminal({
  initialSessions,
  categories,
  serviceName,
  showDevHint,
}: ServiceWorkOrderTerminalProps) {
  const router = useRouter();
  const [sessions, setSessions] =
    useState<ZeroKnowledgeSessionView[]>(initialSessions);
  const [banner, setBanner] = useState<{
    type: "info" | "warn" | "error";
    text: string;
  } | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [whatsappShare, setWhatsappShare] =
    useState<WhatsappShareResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleOpenSession(payload: {
    vin?: string;
    plate?: string;
  }): Promise<boolean> {
    setBanner(null);
    setWhatsappShare(null);

    try {
      const res = await fetch("/api/work-orders/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error ?? "İş emri oturumu açılamadı.",
        });
        return false;
      }

      const opened = data.session as ZeroKnowledgeSessionView;
      setSessions((prev) => [
        opened,
        ...prev.filter((s) => s.sessionId !== opened.sessionId),
      ]);

      if (data.plateChangeDetected) {
        setBanner({
          type: "warn",
          text: "Aynı şase farklı bir plaka ile okutuldu. Araç sahibine plaka değişikliği onay uyarısı gönderildi.",
        });
      } else {
        setBanner({
          type: "info",
          text: "Geçici Sıfır Bilgi iş emri oturumu açıldı. Ham şase ve plaka ekranda gösterilmez.",
        });
      }

      router.refresh();
      return true;
    } catch {
      setBanner({ type: "error", text: "Sunucuya bağlanılamadı." });
      return false;
    }
  }

  async function handleCloseSession(sessionId: string) {
    setClosingId(sessionId);
    setBanner(null);
    try {
      const res = await fetch(`/api/work-orders/${sessionId}/close`, {
        method: "POST",
      });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
        setBanner({
          type: "info",
          text: "Araç teslim edildi. İş emri oturumu kapatıldı ve erişim sonlandırıldı.",
        });
        router.refresh();
      }
    } finally {
      setClosingId(null);
    }
  }

  function handleMaintenanceCompleted(result: {
    sessionId: string;
    kmWarning: boolean;
    whatsappShare: WhatsappShareResult | null;
  }) {
    setSessions((prev) =>
      prev.filter((s) => s.sessionId !== result.sessionId)
    );
    setWhatsappShare(result.whatsappShare);
    setCopied(false);
    setBanner({
      type: result.kmWarning ? "warn" : "info",
      text: result.kmWarning
        ? "Bakım kaydı KM uyarısı ile eklendi, geçici iş emri oturumu kapatıldı."
        : "Bakım kaydı doğrulandı, anonim rapora işlendi ve geçici iş emri oturumu kapatıldı.",
    });
    router.refresh();
  }

  async function copyWhatsappText() {
    if (!whatsappShare) return;
    await navigator.clipboard.writeText(whatsappShare.messageText);
    setCopied(true);
  }

  return (
    <div className="space-y-6">
      <CameraOcrScanner
        onOpenSession={handleOpenSession}
        showDevHint={showDevHint}
      />

      {banner && (
        <div
          className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm font-semibold ${
            banner.type === "warn"
              ? "border-amber-warn/40 bg-amber-warn/10 text-navy"
              : banner.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-digital-green/30 bg-digital-green/10 text-navy"
          }`}
        >
          {banner.type === "warn" ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-warn" />
          ) : banner.type === "error" ? (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-digital-green" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* PRO-only WhatsApp Summary & Customer Digital Approval Link */}
      {whatsappShare && (
        <section className="space-y-3 rounded-3xl border-2 border-digital-green bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-digital-green" />
              <h3 className="text-base font-extrabold text-navy">
                PRO Müşteri Onay Linki &amp; WhatsApp Özeti Hazır
              </h3>
            </div>
            <span className="rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
              7 Gün Geçerli
            </span>
          </div>

          <pre className="whitespace-pre-wrap rounded-2xl border border-slate-200 bg-cloud p-4 font-sans text-xs font-semibold leading-relaxed text-navy">
            {whatsappShare.messageText}
          </pre>

          <div className="flex flex-wrap gap-2.5">
            <a
              href={whatsappShare.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-digital-green px-4 text-xs font-extrabold text-white transition hover:brightness-95"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp&apos;ta Gönder
            </a>

            <button
              type="button"
              onClick={copyWhatsappText}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy transition hover:border-electric"
            >
              <Copy className="h-4 w-4" />
              {copied ? "Kopyalandı ✓" : "Mesajı Kopyala"}
            </button>

            <Link
              href={whatsappShare.approvalPath}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-4 text-xs font-bold text-white transition hover:bg-electric-dark"
            >
              <ExternalLink className="h-4 w-4" />
              Müşteri Onay Sayfasını Aç
            </Link>
          </div>
        </section>
      )}

      {/* Active Temporary WorkOrderSessions */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-navy">
            Aktif Servisteki Araç Oturumları ({sessions.length})
          </h2>
          <span className="text-xs font-semibold text-slate-muted">
            Ham Şase / Plaka Gizli
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm font-medium text-slate-muted">
            Şu anda açık iş emri oturumu yok. Yukarıdan kamera/OCR ile araç
            kabulü başlatın.
          </div>
        ) : (
          <div className="space-y-6">
            {sessions.map((s) => (
              <div
                key={s.sessionId}
                className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-muted">
                    <Clock className="h-4 w-4 text-electric" />
                    <span>
                      Oturum Bitiş:{" "}
                      {new Date(s.expiresAt).toLocaleTimeString("tr-TR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCloseSession(s.sessionId)}
                    disabled={closingId === s.sessionId}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy transition hover:border-red-300 hover:text-red-700 disabled:opacity-60"
                  >
                    {closingId === s.sessionId
                      ? "Kapatılıyor..."
                      : "İşlemsiz Teslim Et & Kapat"}
                  </button>
                </div>

                <VehicleHeroCard
                  brand={s.vehicle.brand}
                  model={s.vehicle.model}
                  year={s.vehicle.year}
                  bodyType={s.vehicle.bodyType}
                  currentKm={s.vehicle.currentKm}
                  zeroKnowledgeBadge="Sıfır Bilgi • Şase/Plaka Gizli"
                  nextServiceKm={s.vehicle.nextServiceKm}
                  verifiedLabel="Serviste Doğrulandı"
                />

                {/* 60s Quick Maintenance Form */}
                <QuickMaintenanceForm
                  sessionId={s.sessionId}
                  currentVehicleKm={s.vehicle.currentKm}
                  categories={categories}
                  onCompleted={handleMaintenanceCompleted}
                />

                {/* BASIC Tier Lock Incentive Card */}
                {s.lockReason === "BASIC_TIER" &&
                  s.lockedOtherRecordsCount > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-electric/30 bg-electric/5 p-4">
                      <div className="flex items-start gap-3">
                        <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-electric text-white">
                          <Lock className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-navy">
                            {s.lockedOtherRecordsCount} adet geçmiş kaydı görmek
                            için Pro&apos;ya geç
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-slate-muted">
                            {serviceName} şu an Basic pakette. Yalnızca kendi
                            servis kayıtlarınız görüntülenir; diğer servis
                            kayıtları kilitlidir.
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-electric px-4 text-xs font-extrabold text-white">
                        <Sparkles className="h-4 w-4" />
                        90 Gün Pro Dene
                      </span>
                    </div>
                  )}

                {/* PRO without Owner Consent Notice */}
                {s.lockReason === "NO_OWNER_CONSENT" &&
                  s.lockedOtherRecordsCount > 0 && (
                    <div className="flex items-center gap-3 rounded-2xl border border-amber-warn/30 bg-amber-warn/10 p-4 text-xs font-bold text-navy">
                      <Lock className="h-5 w-5 shrink-0 text-amber-warn" />
                      <span>
                        Araç sahibi geçmiş paylaşım iznini kapattığı için diğer
                        servislere ait {s.lockedOtherRecordsCount} kayıt
                        gizlenmektedir.
                      </span>
                    </div>
                  )}

                {/* Visible Technical Maintenance History */}
                <div className="space-y-2.5">
                  <h3 className="text-sm font-extrabold text-navy">
                    Görüntülenebilen Teknik Geçmiş ({s.visibleRecords.length})
                  </h3>

                  {s.visibleRecords.length === 0 ? (
                    <p className="rounded-2xl border border-slate-100 bg-cloud px-4 py-3 text-xs font-medium text-slate-muted">
                      Bu araç için yetkiniz dahilinde görüntülenecek kayıt
                      bulunmuyor.
                    </p>
                  ) : (
                    s.visibleRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-cloud px-4 py-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-navy">
                              {rec.title}
                            </p>
                            {rec.kmWarning && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-warn/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-warn">
                                <AlertTriangle className="h-3 w-3" />
                                KM Uyarısı
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-slate-muted">
                            {rec.serviceLabel} •{" "}
                            {rec.kmAtService.toLocaleString("tr-TR")} km •{" "}
                            {new Date(rec.performedAt).toLocaleDateString(
                              "tr-TR"
                            )}
                          </p>
                          {rec.partsSummary && (
                            <p className="mt-0.5 text-xs font-medium text-navy">
                              Parça: {rec.partsSummary}
                            </p>
                          )}
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            rec.isOwnServiceRecord
                              ? "bg-electric/10 text-electric"
                              : "bg-digital-green/15 text-navy"
                          }`}
                        >
                          {rec.isOwnServiceRecord ? "Sizin Kaydınız" : "Ağ Kaydı"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
