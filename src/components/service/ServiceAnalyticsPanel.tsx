"use client";

import { useState } from "react";
import { AlertTriangle, BarChart3, Lock, Sparkles } from "lucide-react";
import type {
  AnalyticsRange,
  AnonymizedServiceReport,
} from "@/lib/service-analytics";
import { CountUp } from "@/components/bits/CountUp";

const RANGE_TABS: Array<{ id: AnalyticsRange; label: string }> = [
  { id: "daily", label: "Günlük" },
  { id: "weekly", label: "Haftalık" },
  { id: "monthly", label: "Aylık" },
];

export function ServiceAnalyticsPanel({
  initialReport,
}: {
  initialReport: AnonymizedServiceReport;
}) {
  const [report, setReport] = useState<AnonymizedServiceReport>(initialReport);
  const [loading, setLoading] = useState(false);

  async function switchRange(range: AnalyticsRange) {
    if (report.lockedRanges.includes(range)) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/service/analytics?range=${range}`);
      if (res.ok) {
        const data = (await res.json()) as AnonymizedServiceReport;
        setReport(data);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-electric" />
            <h2 className="text-lg font-extrabold text-navy">
              Anonim Servis Raporu
            </h2>
          </div>
          <p className="mt-0.5 text-xs font-medium text-slate-muted">
            Plaka, şase ve müşteri bilgisi içermez; yalnızca marka, model,
            işlem ve parça özeti tutulur.
          </p>
        </div>

        {/* Period Switcher */}
        <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-cloud p-1">
          {RANGE_TABS.map((tab) => {
            const locked = report.lockedRanges.includes(tab.id);
            const active = report.effectiveRange === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={locked || loading}
                onClick={() => switchRange(tab.id)}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition ${
                  active
                    ? "bg-navy text-white shadow-xs"
                    : locked
                    ? "cursor-not-allowed text-slate-400"
                    : "text-navy hover:bg-white"
                }`}
              >
                {locked && <Lock className="h-3.5 w-3.5" />}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {!report.isProActive && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-electric/25 bg-electric/5 px-4 py-3 text-xs font-bold text-navy">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-electric" />
            Basic pakette yalnızca aylık özet açıktır. Günlük ve haftalık canlı
            kırılımlar Pro pakette açılır.
          </span>
        </div>
      )}

      {/* KPI Tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-100 bg-cloud p-4">
          <p className="text-xs font-semibold text-slate-muted">
            Dönem İşlemi
          </p>
          <p className="mt-1 text-2xl font-extrabold text-navy">
            <CountUp to={report.totalOperations} durationMs={700} />
          </p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-cloud p-4">
          <p className="text-xs font-semibold text-slate-muted">
            Aylık Doğrulanan
          </p>
          <p className="mt-1 text-2xl font-extrabold text-digital-green">
            <CountUp
              to={report.monthlySummary?.verifiedRecordsCount ?? 0}
              durationMs={700}
            />
          </p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-cloud p-4">
          <p className="text-xs font-semibold text-slate-muted">
            KM Uyarı Sayısı
          </p>
          <p className="mt-1 text-2xl font-extrabold text-amber-warn">
            <CountUp to={report.kmWarningCount} durationMs={650} />
          </p>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-cloud p-4">
          <p className="text-xs font-semibold text-slate-muted">Ort. KM</p>
          <p className="mt-1 text-2xl font-extrabold text-navy">
            {report.monthlySummary?.avgVehicleKm ? (
              <CountUp to={report.monthlySummary.avgVehicleKm} />
            ) : (
              "—"
            )}
          </p>
        </div>
      </div>

      {/* Brand/Model + Recent Anonymized Logs */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-cloud p-4">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-muted">
            Marka / Model Dağılımı
          </h3>
          {report.topBrands.length === 0 ? (
            <p className="mt-2 text-xs text-slate-muted">Kayıt yok.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {report.topBrands.map((b) => (
                <li
                  key={b.label}
                  className="flex items-center justify-between text-xs font-bold text-navy"
                >
                  <span>{b.label}</span>
                  <span className="rounded-lg bg-white px-2 py-0.5 text-electric">
                    {b.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-100 bg-cloud p-4 lg:col-span-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-muted">
            Son Anonim İşlem &amp; Parça Kayıtları
          </h3>
          {report.recentEntries.length === 0 ? (
            <p className="mt-2 text-xs text-slate-muted">
              Bu aralıkta kayıt bulunmuyor.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {report.recentEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-extrabold text-navy">
                      {entry.vehicleBrand} {entry.vehicleModel} —{" "}
                      {entry.operationTitle}
                    </p>
                    {entry.partsSummary && (
                      <p className="text-[11px] font-medium text-slate-muted">
                        Parça: {entry.partsSummary}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {entry.kmWarning && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-warn/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-warn">
                        <AlertTriangle className="h-3 w-3" />
                        KM Uyarısı
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-slate-muted">
                      {new Date(entry.performedAt).toLocaleDateString("tr-TR")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
