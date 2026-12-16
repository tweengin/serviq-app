"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CarFront, CheckCircle2, Lock, Plus, X } from "lucide-react";
import {
  BODY_TYPE_LABELS,
  inferBodyType,
  POPULAR_BRAND_PRESETS,
  type StudioBodyType,
} from "@/lib/vehicle-catalog";
import {
  FUEL_TYPE_OPTIONS,
  isValidIsoVin,
  type FuelTypeCode,
} from "@/lib/vehicle-validation";

export function AddVehicleForm({
  defaultOpen = false,
}: {
  defaultOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);

  const [vin, setVin] = useState("");
  const [plate, setPlate] = useState("");
  const [brand, setBrand] = useState("Volkswagen");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("2023");
  const [currentKm, setCurrentKm] = useState("0");
  const [fuelType, setFuelType] = useState<FuelTypeCode>("BENZIN");
  const [bodyType, setBodyType] = useState<StudioBodyType>("HATCHBACK");
  const [shareHistoryWithPro, setShareHistoryWithPro] = useState(true);
  const [ruhsatConfirmed, setRuhsatConfirmed] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimedNotice, setClaimedNotice] = useState<string | null>(null);

  function handleModelChange(nextModel: string) {
    setModel(nextModel);
    setBodyType(inferBodyType(brand, nextModel, bodyType));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setClaimedNotice(null);

    if (!isValidIsoVin(vin)) {
      setError(
        "Şase numarası 17 haneli olmalı ve I, O, Q harfleri içermemelidir."
      );
      return;
    }
    if (!ruhsatConfirmed) {
      setError("Devam etmek için ruhsat eşleştirme onayını işaretleyin.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vin,
          plate,
          brand,
          model,
          year: Number(year),
          currentKm: Number(currentKm),
          fuelType,
          bodyType,
          shareHistoryWithPro,
          ruhsatConfirmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Araç eklenemedi.");
        return;
      }

      if (data.claimed) {
        const count = Number(data.importedRecordsCount ?? 0);
        setClaimedNotice(
          count > 0
            ? `Aracınız mevcut servis kaydıyla otomatik eşleştirildi! Önceden girilen ${count} adet bakım kaydı hesabınıza aktarıldı.`
            : "Aracınız mevcut sistem kaydıyla otomatik olarak hesabınıza bağlandı!"
        );
      }

      setVin("");
      setPlate("");
      setModel("");
      setRuhsatConfirmed(false);
      if (!data.claimed) {
        setOpen(false);
      }
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <div className="space-y-3">
        {claimedNotice && (
          <div className="flex items-center gap-2 rounded-2xl border border-digital-green/40 bg-digital-green/15 px-4 py-3 text-xs font-extrabold text-navy">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-digital-green" />
            <span>{claimedNotice}</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setClaimedNotice(null);
            setOpen(true);
          }}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white shadow-sm transition hover:bg-electric-dark"
        >
          <Plus className="h-5 w-5" />
          Yeni Araç Ekle
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm sm:p-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CarFront className="h-5 w-5 text-electric" />
          <h2 className="text-base font-extrabold text-navy">
            Şifreli Araç Kaydı / Ruhsat Eşleştirme
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl text-slate-muted hover:bg-cloud hover:text-navy"
          aria-label="Kapat"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {claimedNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-digital-green/40 bg-digital-green/15 px-4 py-3 text-xs font-extrabold text-navy">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-digital-green" />
          <span>{claimedNotice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-navy">
              Şase Numarası (17 Hane)
            </label>
            <span
              className={`text-[11px] font-bold ${
                isValidIsoVin(vin) ? "text-digital-green" : "text-slate-muted"
              }`}
            >
              {isValidIsoVin(vin) ? "Geçerli ✓" : `${vin.length}/17`}
            </span>
          </div>
          <input
            type="text"
            required
            maxLength={17}
            value={vin}
            onChange={(e) =>
              setVin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
            }
            placeholder="WVWZZZ1KZAW123456"
            className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">Plaka</label>
          <input
            type="text"
            required
            maxLength={12}
            value={plate}
            onChange={(e) => setPlate(e.target.value.toLocaleUpperCase("tr-TR"))}
            placeholder="34 ABC 123"
            className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">Marka</label>
          <input
            list="serviq-brands"
            required
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          />
          <datalist id="serviq-brands">
            {POPULAR_BRAND_PRESETS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">Model</label>
          <input
            type="text"
            required
            value={model}
            onChange={(e) => handleModelChange(e.target.value)}
            placeholder="Örn. Golf, Corolla, Egea, T10X"
            className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-bold text-navy">
              Kasa Tipi
            </label>
            <select
              value={bodyType}
              onChange={(e) => setBodyType(e.target.value as StudioBodyType)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-navy focus:border-electric focus:outline-none sm:text-sm"
            >
              {(Object.keys(BODY_TYPE_LABELS) as StudioBodyType[]).map((bt) => (
                <option key={bt} value={bt}>
                  {BODY_TYPE_LABELS[bt]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-navy">Yakıt</label>
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value as FuelTypeCode)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-navy focus:border-electric focus:outline-none sm:text-sm"
            >
              {FUEL_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-bold text-navy">Yıl</label>
            <input
              type="number"
              min={1980}
              max={2028}
              required
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-navy">
              Güncel KM
            </label>
            <input
              type="number"
              min={0}
              required
              value={currentKm}
              onChange={(e) => setCurrentKm(e.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-2.5">
          <input
            type="checkbox"
            checked={shareHistoryWithPro}
            onChange={(e) => setShareHistoryWithPro(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-electric"
          />
          <span className="text-xs font-semibold text-navy">
            Araç servisteyken yetkili Pro servislerin geçmiş bakım özetini
            görmesine izin ver.
          </span>
        </label>

        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-2.5">
          <input
            type="checkbox"
            checked={ruhsatConfirmed}
            onChange={(e) => setRuhsatConfirmed(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-digital-green"
          />
          <span className="text-xs font-semibold text-navy">
            Aracın ruhsat sahibi/yetkilisi olduğumu, girdiğim şase ve plaka
            bilgilerinin ruhsatla eşleştiğini doğruluyorum.{" "}
            <strong className="text-[#EF4444]">(Zorunlu)</strong>
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted">
          <Lock className="h-4 w-4 text-digital-green" />
          Şase ve plaka AES-256-GCM + HMAC-SHA256 ile korunur. Servis geçmişi
          varsa otomatik eşleşir.
        </span>

        <button
          type="submit"
          disabled={loading || !ruhsatConfirmed || !isValidIsoVin(vin)}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-electric px-6 text-sm font-bold text-white transition hover:bg-electric-dark disabled:opacity-50"
        >
          {loading ? "Şifreleniyor..." : "Aracı Kaydet / Eşleştir"}
        </button>
      </div>
    </form>
  );
}
