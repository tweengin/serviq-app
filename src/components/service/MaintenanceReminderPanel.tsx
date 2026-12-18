"use client";

import React, { useMemo, useState } from "react";
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  Gauge,
  Lock,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  buildReminderMessage,
  calculateMaintenanceEstimate,
  DEFAULT_INTERVAL_KM,
  DEFAULT_INTERVAL_MONTHS,
  formatTrDate,
  type MaintenanceReminderCandidate,
  type SentReminderItem,
} from "@/lib/maintenance-reminder";

export function MaintenanceReminderPanel({
  isProActive,
  eligibleRecords,
  initialReminders,
}: {
  isProActive: boolean;
  eligibleRecords: MaintenanceReminderCandidate[];
  initialReminders: SentReminderItem[];
}) {
  const initialSelected = eligibleRecords[0] ?? null;
  const initialEstimate = initialSelected
    ? calculateMaintenanceEstimate({
        performedAt: initialSelected.performedAt,
        kmAtService: initialSelected.kmAtService,
        previousPerformedAt: initialSelected.previousPerformedAt,
        previousKm: initialSelected.previousKm,
      })
    : null;

  const [selectedRecordId, setSelectedRecordId] = useState<string>(
    initialSelected?.maintenanceRecordId ?? ""
  );
  const [intervalMonths, setIntervalMonths] = useState<number>(
    DEFAULT_INTERVAL_MONTHS
  );
  const [intervalKm, setIntervalKm] = useState<number>(DEFAULT_INTERVAL_KM);
  const [recommendedDate, setRecommendedDate] = useState<string>(
    initialEstimate?.recommendedDateInput ?? ""
  );
  const [messageText, setMessageText] = useState<string>(() =>
    initialSelected && initialEstimate
      ? buildReminderMessage({
          lastServiceDate: initialEstimate.lastServiceDate,
          recommendedDate: initialEstimate.recommendedDate,
          targetKm: initialEstimate.targetKm,
          monthlyAvgKm: initialEstimate.monthlyAvgKm,
        })
      : ""
  );

  const [reminders, setReminders] =
    useState<SentReminderItem[]>(initialReminders);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSentResult, setLastSentResult] = useState<{
    whatsappUrl: string;
    hasDirectPhone: boolean;
    vehicleLabel: string;
  } | null>(null);

  const upcomingList = useMemo(() => {
    return eligibleRecords
      .map((item) => ({
        item,
        estimate: calculateMaintenanceEstimate({
          performedAt: item.performedAt,
          kmAtService: item.kmAtService,
          previousPerformedAt: item.previousPerformedAt,
          previousKm: item.previousKm,
          intervalMonths: DEFAULT_INTERVAL_MONTHS,
          intervalKm: DEFAULT_INTERVAL_KM,
        }),
      }))
      .filter(({ estimate }) => estimate.isUpcoming)
      .sort(
        (a, b) =>
          a.estimate.daysUntilRecommended - b.estimate.daysUntilRecommended
      );
  }, [eligibleRecords]);

  const selectedCandidate = useMemo(
    () =>
      eligibleRecords.find((r) => r.maintenanceRecordId === selectedRecordId) ??
      null,
    [eligibleRecords, selectedRecordId]
  );

  const currentEstimate = useMemo(() => {
    if (!selectedCandidate) return null;
    return calculateMaintenanceEstimate({
      performedAt: selectedCandidate.performedAt,
      kmAtService: selectedCandidate.kmAtService,
      previousPerformedAt: selectedCandidate.previousPerformedAt,
      previousKm: selectedCandidate.previousKm,
      intervalMonths,
      intervalKm,
    });
  }, [selectedCandidate, intervalMonths, intervalKm]);

  function applySelection(
    candidate: MaintenanceReminderCandidate,
    months: number,
    km: number
  ) {
    const est = calculateMaintenanceEstimate({
      performedAt: candidate.performedAt,
      kmAtService: candidate.kmAtService,
      previousPerformedAt: candidate.previousPerformedAt,
      previousKm: candidate.previousKm,
      intervalMonths: months,
      intervalKm: km,
    });
    setSelectedRecordId(candidate.maintenanceRecordId);
    setRecommendedDate(est.recommendedDateInput);
    setMessageText(
      buildReminderMessage({
        lastServiceDate: est.lastServiceDate,
        recommendedDate: est.recommendedDate,
        targetKm: est.targetKm,
        monthlyAvgKm: est.monthlyAvgKm,
      })
    );
    setError(null);
    setLastSentResult(null);
  }

  function handleCandidateChange(nextId: string) {
    const found = eligibleRecords.find((r) => r.maintenanceRecordId === nextId);
    if (!found) {
      setSelectedRecordId(nextId);
      return;
    }
    applySelection(found, intervalMonths, intervalKm);
  }

  function handlePeriodChange(nextMonths: number, nextKm: number) {
    const safeMonths = Number.isFinite(nextMonths)
      ? Math.min(60, Math.max(1, nextMonths))
      : DEFAULT_INTERVAL_MONTHS;
    const safeKm = Number.isFinite(nextKm)
      ? Math.min(100000, Math.max(1000, nextKm))
      : DEFAULT_INTERVAL_KM;

    setIntervalMonths(safeMonths);
    setIntervalKm(safeKm);

    if (selectedCandidate) {
      const est = calculateMaintenanceEstimate({
        performedAt: selectedCandidate.performedAt,
        kmAtService: selectedCandidate.kmAtService,
        previousPerformedAt: selectedCandidate.previousPerformedAt,
        previousKm: selectedCandidate.previousKm,
        intervalMonths: safeMonths,
        intervalKm: safeKm,
      });
      setRecommendedDate(est.recommendedDateInput);
      setMessageText(
        buildReminderMessage({
          lastServiceDate: est.lastServiceDate,
          recommendedDate: est.recommendedDate,
          targetKm: est.targetKm,
          monthlyAvgKm: est.monthlyAvgKm,
        })
      );
    }
  }

  function handleDateOverride(nextDateValue: string) {
    setRecommendedDate(nextDateValue);
    if (selectedCandidate && currentEstimate && nextDateValue) {
      setMessageText(
        buildReminderMessage({
          lastServiceDate: currentEstimate.lastServiceDate,
          recommendedDate: nextDateValue,
          targetKm: currentEstimate.targetKm,
          monthlyAvgKm: currentEstimate.monthlyAvgKm,
        })
      );
    }
  }

  function resetMessageToAuto() {
    if (!currentEstimate) return;
    setMessageText(
      buildReminderMessage({
        lastServiceDate: currentEstimate.lastServiceDate,
        recommendedDate: recommendedDate || currentEstimate.recommendedDate,
        targetKm: currentEstimate.targetKm,
        monthlyAvgKm: currentEstimate.monthlyAvgKm,
      })
    );
  }

  if (!isProActive) {
    return (
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-muted">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-navy">
              Bakım Hatırlatma (PRO Özelliği)
            </h2>
            <p className="text-xs font-medium text-slate-muted">
              Hatırlatma izni vermiş araç sahiplerinin yaklaşan periyodik
              bakımlarını otomatik hesaplayıp WhatsApp ile davet gönderme
              yalnızca PRO pakette açıktır.
            </p>
          </div>
        </div>
      </section>
    );
  }

  async function handleSendReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCandidate || !currentEstimate) return;
    setError(null);
    setLastSentResult(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/recalls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maintenanceRecordId: selectedCandidate.maintenanceRecordId,
          messageText,
          recommendedDate: recommendedDate || currentEstimate.recommendedDateInput,
          intervalMonths,
          intervalKm,
          reason: `Periyodik Bakım Hatırlatma (${intervalMonths} ay / ${intervalKm.toLocaleString("tr-TR")} km)`,
          channel: "WHATSAPP",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Bakım hatırlatması kaydedilemedi.");
        return;
      }

      const saved = data.reminder as SentReminderItem;
      setReminders((prev) => [saved, ...prev]);

      const url = String(data.whatsappUrl || "");
      setLastSentResult({
        whatsappUrl: url,
        hasDirectPhone: Boolean(data.hasDirectPhone),
        vehicleLabel: selectedCandidate.vehicleLabel,
      });

      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-electric/10 text-electric">
            <BellRing className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-navy">
              Periyodik Bakım Hatırlatma
            </h2>
            <p className="text-xs font-medium text-slate-muted">
              12 ay / 15.000 km ve araç kullanım ortalamasına göre akıllı
              hatırlatma
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-digital-green/15 px-3 py-1 text-xs font-extrabold text-navy">
          <ShieldCheck className="h-3.5 w-3.5 text-digital-green" />
          Yalnızca İzinli Müşteriler
        </span>
      </div>

      {/* Upcoming Maintenance Queue (<= 30 days) */}
      <div className="space-y-3 rounded-2xl border border-amber-warn/35 bg-amber-warn/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-warn" />
            <h3 className="text-sm font-extrabold text-navy">
              Bakımı Yaklaşanlar (30 Gün ve Altı)
            </h3>
          </div>
          <span className="rounded-full bg-amber-warn/20 px-2.5 py-0.5 text-xs font-extrabold text-navy">
            {upcomingList.length} Araç
          </span>
        </div>

        {upcomingList.length === 0 ? (
          <p className="rounded-xl bg-white/80 px-3.5 py-2.5 text-xs font-medium text-slate-muted">
            Şu an tahmini bakım tarihine 30 gün veya daha az kalmış izinli
            müşteri bulunmuyor. Aşağıdan herhangi bir izinli aracı seçip manuel
            hatırlatma gönderebilirsiniz.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {upcomingList.map(({ item, estimate }) => {
              const isSelected =
                item.maintenanceRecordId === selectedRecordId;
              return (
                <button
                  key={item.maintenanceRecordId}
                  type="button"
                  onClick={() =>
                    applySelection(item, intervalMonths, intervalKm)
                  }
                  className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                    isSelected
                      ? "border-electric bg-electric/10 shadow-xs"
                      : "border-slate-200 bg-white hover:border-electric"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-navy sm:text-sm">
                      {item.vehicleLabel}
                    </p>
                    <p className="truncate text-[11px] font-medium text-slate-muted">
                      Hedef: {formatTrDate(estimate.recommendedDate)} •{" "}
                      {estimate.targetKm.toLocaleString("tr-TR")} km
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                      estimate.daysUntilRecommended <= 0
                        ? "bg-[#EF4444] text-white"
                        : "bg-amber-warn text-white"
                    }`}
                  >
                    {estimate.daysUntilRecommended <= 0
                      ? "Süresi Geldi"
                      : `${estimate.daysUntilRecommended} gün`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Reminder Form */}
      {eligibleRecords.length === 0 ? (
        <p className="rounded-2xl border border-slate-100 bg-cloud p-4 text-xs font-medium text-slate-muted">
          Şu an bakım hatırlatma izni aktif olan geçmiş servis kaydı
          bulunmuyor. Müşteri WhatsApp onay linkinden veya panelinden hatırlatma
          iznini açtığında burada otomatik listelenir.
        </p>
      ) : (
        <form onSubmit={handleSendReminder} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          {lastSentResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-digital-green/40 bg-digital-green/10 p-4">
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-2 text-xs font-extrabold text-navy">
                  <CheckCircle2 className="h-4 w-4 text-digital-green" />
                  {lastSentResult.vehicleLabel} için hatırlatma kaydedildi.
                </span>
                <p className="text-[11px] font-medium text-slate-muted">
                  {lastSentResult.hasDirectPhone
                    ? "Müşteri numarasıyla WhatsApp sohbeti açıldı; tek tıkla gönderebilirsiniz."
                    : "Kayıtlı telefon yoksa WhatsApp kişi seçimiyle açılır."}
                </p>
              </div>
              <a
                href={lastSentResult.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-digital-green px-4 text-xs font-extrabold text-white shadow-xs hover:brightness-95"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp&apos;ta Aç
              </a>
            </div>
          )}

          {/* Vehicle & Period Controls */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-navy">
                İzinli Araç Seçimi (Plaka / Şase Gizli)
              </label>
              <select
                value={selectedRecordId}
                onChange={(e) => handleCandidateChange(e.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              >
                {eligibleRecords.map((rec) => (
                  <option
                    key={rec.maintenanceRecordId}
                    value={rec.maintenanceRecordId}
                  >
                    {rec.vehicleLabel} • {formatTrDate(rec.performedAt)} (
                    {rec.kmAtService.toLocaleString("tr-TR")} km)
                    {rec.recordCount >= 2 ? " • Ortalama Aktif" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">
                Standart Süre (Ay)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={intervalMonths}
                onChange={(e) =>
                  handlePeriodChange(Number(e.target.value), intervalKm)
                }
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-navy focus:border-electric focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">
                Periyot (KM)
              </label>
              <input
                type="number"
                min={1000}
                max={100000}
                step={500}
                value={intervalKm}
                onChange={(e) =>
                  handlePeriodChange(intervalMonths, Number(e.target.value))
                }
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-navy focus:border-electric focus:outline-none"
              />
            </div>
          </div>

          {/* Calculated Maintenance Summary Card */}
          {selectedCandidate && currentEstimate && (
            <div className="space-y-3 rounded-2xl border border-electric/25 bg-[#F4F8FF] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy">
                  <Gauge className="h-4 w-4 text-electric" />
                  Hesaplanan Bakım Özeti
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    currentEstimate.usedAverage
                      ? "bg-digital-green/15 text-navy"
                      : "bg-white text-slate-muted"
                  }`}
                >
                  {currentEstimate.usedAverage
                    ? `${selectedCandidate.recordCount} kayıt üzerinden ortalama aktif`
                    : "Tek kayıt — standart periyot baz alındı"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl bg-white p-3">
                  <p className="text-[11px] font-bold text-slate-muted">
                    Son Bakım
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-navy">
                    {formatTrDate(currentEstimate.lastServiceDate)}
                  </p>
                  <p className="text-[11px] font-semibold text-electric">
                    {currentEstimate.lastKm.toLocaleString("tr-TR")} km
                  </p>
                </div>

                <div className="rounded-xl bg-white p-3">
                  <p className="text-[11px] font-bold text-slate-muted">
                    Standart Periyot
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-navy">
                    {currentEstimate.intervalMonths} Ay
                  </p>
                  <p className="text-[11px] font-semibold text-slate-muted">
                    {currentEstimate.intervalKm.toLocaleString("tr-TR")} km
                  </p>
                </div>

                <div className="rounded-xl bg-white p-3">
                  <p className="text-[11px] font-bold text-slate-muted">
                    Aylık Ortalama
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-navy">
                    {currentEstimate.monthlyAvgKm
                      ? `~${currentEstimate.monthlyAvgKm.toLocaleString("tr-TR")} km/ay`
                      : "Hesaplanamadı"}
                  </p>
                  <p className="text-[11px] font-medium text-slate-muted">
                    {currentEstimate.monthlyAvgKm
                      ? "Son 2 kayıt farkı"
                      : "2+ bakım sonrası açılır"}
                  </p>
                </div>

                <div className="rounded-xl bg-white p-3">
                  <p className="text-[11px] font-bold text-slate-muted">
                    Tahmini Tarih / Hedef KM
                  </p>
                  <p className="mt-0.5 text-xs font-extrabold text-electric">
                    {formatTrDate(currentEstimate.recommendedDate)}
                  </p>
                  <p className="text-[11px] font-semibold text-navy">
                    {currentEstimate.targetKm.toLocaleString("tr-TR")} km
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Recommended Date + Editable WhatsApp Message */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-navy">
                <CalendarClock className="h-3.5 w-3.5 text-electric" />
                Önerilen Hatırlatma Tarihi
              </label>
              <input
                type="date"
                value={recommendedDate}
                onChange={(e) => handleDateOverride(e.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              />
              <p className="mt-1 text-[11px] font-medium text-slate-muted">
                Otomatik hesaplanır, isterseniz elle değiştirebilirsiniz.
              </p>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-navy">
                  WhatsApp Hazır Mesaj Metni (Düzenlenebilir)
                </label>
                <button
                  type="button"
                  onClick={resetMessageToAuto}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-electric hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  Otomatiğe Sıfırla
                </button>
              </div>
              <textarea
                rows={4}
                required
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm font-medium text-navy focus:border-electric focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || messageText.trim().length < 10}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-digital-green px-6 text-sm font-extrabold text-white shadow-sm transition hover:brightness-95 disabled:opacity-60 sm:w-auto"
          >
            <MessageCircle className="h-5 w-5" />
            {submitting
              ? "Hazırlanıyor..."
              : "WhatsApp ile Hatırlatma Gönder"}
          </button>
        </form>
      )}

      {/* Sent Reminders History */}
      {reminders.length > 0 && (
        <div className="space-y-2.5 border-t border-slate-100 pt-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-muted">
            GÖNDERİLEN SON HATIRLATMALAR ({reminders.length})
          </h3>
          {reminders.slice(0, 8).map((rc) => (
            <div
              key={rc.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-cloud px-4 py-3 text-xs"
            >
              <div className="min-w-0">
                <p className="font-extrabold text-navy">{rc.vehicleLabel}</p>
                <p className="text-slate-muted">
                  {rc.reason} • Kanal: {rc.channel} •{" "}
                  {rc.sentAt ? formatTrDate(rc.sentAt) : "Planlandı"}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-digital-green/15 px-3 py-1 text-[11px] font-extrabold text-navy">
                GÖNDERİLDİ
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
