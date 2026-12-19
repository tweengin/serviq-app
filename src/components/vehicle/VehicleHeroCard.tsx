import React from "react";
import { CalendarClock, CheckCircle2, Lock } from "lucide-react";
import {
  resolveVehicleVisual,
  type StudioBodyType,
} from "@/lib/vehicle-catalog";
import { CountUp } from "@/components/bits/CountUp";

interface VehicleHeroCardProps {
  brand: string;
  model: string;
  year: number;
  bodyType?: StudioBodyType | null;
  currentKm: number;
  /** Only passed on owner screens; NEVER pass raw plate to service screens */
  displayPlate?: string;
  /** Used on Zero-Knowledge service screens instead of plate/VIN */
  zeroKnowledgeBadge?: string;
  nextServiceKm?: number | null;
  verifiedLabel?: string;
}

export function VehicleHeroCard({
  brand,
  model,
  year,
  bodyType,
  currentKm,
  displayPlate,
  zeroKnowledgeBadge,
  nextServiceKm,
  verifiedLabel = "Doğrulandı",
}: VehicleHeroCardProps) {
  const visual = resolveVehicleVisual(brand, model, bodyType);
  const remainingKm =
    nextServiceKm && nextServiceKm > currentKm
      ? nextServiceKm - currentKm
      : null;
  const isMaintenanceSoon = remainingKm !== null && remainingKm <= 6000;

  return (
    <div className="serviq-card overflow-hidden rounded-3xl border border-slate-200/90 bg-white">
      {/* Showroom Studio Backdrop + Verified Pill */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#E4EEFC] via-[#EEF4FC] to-white px-5 pt-4 pb-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 right-8 h-44 w-44 rounded-full bg-electric/12 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-1/2 h-5 w-60 -translate-x-1/2 rounded-full bg-navy/10 blur-md"
        />

        <div className="relative flex items-center justify-between gap-2">
          <span className="rounded-full border border-white/80 bg-white/95 px-3 py-1 text-[11px] font-bold text-slate-muted shadow-xs">
            {year} • {visual.bodyLabel}
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-digital-green px-3 py-1 text-xs font-extrabold text-white shadow-xs">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {verifiedLabel}
          </span>
        </div>

        <div className="relative mx-auto mt-1 flex h-48 max-w-sm items-center justify-center sm:h-52">
          <img
            src={visual.imageSrc}
            alt={`${brand} ${model}`}
            className="h-full w-full object-contain [mask-image:radial-gradient(ellipse_78%_76%_at_50%_52%,black_58%,transparent_96%)]"
          />
        </div>
      </div>

      {/* Vehicle Metadata */}
      <div className="space-y-4 px-5 pb-5 pt-2 sm:px-6 sm:pb-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-navy sm:text-2xl">
              {brand} {model}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-muted">
              {displayPlate ? (
                <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-extrabold text-navy">
                  {displayPlate}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-lg bg-navy/5 px-2.5 py-0.5 text-xs font-bold text-navy">
                  <Lock className="h-3 w-3 text-electric" />
                  {zeroKnowledgeBadge ?? "Plaka ve Şase Gizli Oturum"}
                </span>
              )}
              <span>•</span>
              <CountUp to={currentKm} suffix=" km" />
            </div>
          </div>
        </div>

        {/* Next Maintenance Footer */}
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 ${
            isMaintenanceSoon
              ? "border-amber-warn/40 bg-amber-warn/10"
              : "border-slate-200/80 bg-cloud"
          }`}
        >
          <div className="flex items-center gap-3">
            <CalendarClock
              className={`h-5 w-5 shrink-0 ${
                isMaintenanceSoon ? "text-amber-warn" : "text-electric"
              }`}
            />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-muted">
                Sonraki Bakım
              </p>
              <p className="text-sm font-extrabold text-navy">
                {nextServiceKm
                  ? `${nextServiceKm.toLocaleString("tr-TR")} km Periyodik Bakım`
                  : "Henüz bakım aralığı belirlenmedi"}
              </p>
            </div>
          </div>

          {remainingKm !== null && (
            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
                isMaintenanceSoon
                  ? "bg-amber-warn text-white"
                  : "border border-slate-200 bg-white text-navy"
              }`}
            >
              <CountUp to={remainingKm} suffix=" km kaldı" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
