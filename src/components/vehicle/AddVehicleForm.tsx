"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CarFront, Lock, Plus, X } from "lucide-react";
import {
  BODY_TYPE_LABELS,
  inferBodyType,
  POPULAR_BRAND_PRESETS,
  type StudioBodyType,
} from "@/lib/vehicle-catalog";

export function AddVehicleForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [vin, setVin] = useState("");
  const [plate, setPlate] = useState("");
  const [brand, setBrand] = useState("Volkswagen");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("2023");
  const [currentKm, setCurrentKm] = useState("0");
  const [bodyType, setBodyType] = useState<StudioBodyType>("HATCHBACK");
  const [shareHistoryWithPro, setShareHistoryWithPro] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleModelChange(nextModel: string) {
    setModel(nextModel);
    setBodyType(inferBodyType(brand, nextModel, bodyType));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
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
          bodyType,
          shareHistoryWithPro,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Araç eklenemedi.");
        return;
      }

      setVin("");
      setPlate("");
      setModel("");
      setOpen(false);
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white shadow-sm transition hover:bg-electric-dark"
      >
        <Plus className="h-5 w-5" />
        Yeni Araç Ekle
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CarFront className="h-5 w-5 text-electric" />
          <h2 className="text-base font-extrabold text-navy">
            Şifreli Araç Kaydı Oluştur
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

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold text-navy">
            Şase Numarası (17 Hane VIN)
          </label>
          <input
            type="text"
            required
            maxLength={17}
            value={vin}
            onChange={(e) => setVin(e.target.value.toUpperCase())}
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

        <div>
          <label className="block text-xs font-bold text-navy">Kasa Tipi</label>
          <select
            value={bodyType}
            onChange={(e) => setBodyType(e.target.value as StudioBodyType)}
            className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          >
            {(Object.keys(BODY_TYPE_LABELS) as StudioBodyType[]).map((bt) => (
              <option key={bt} value={bt}>
                {BODY_TYPE_LABELS[bt]}
              </option>
            ))}
          </select>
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
            <label className="block text-xs font-bold text-navy">Güncel KM</label>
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

      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-2.5">
        <input
          type="checkbox"
          checked={shareHistoryWithPro}
          onChange={(e) => setShareHistoryWithPro(e.target.checked)}
          className="h-5 w-5 accent-electric"
        />
        <span className="text-xs font-semibold text-navy">
          Araç servisteyken yetkili Pro servislerin geçmiş bakım özetini görmesine
          izin ver.
        </span>
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted">
          <Lock className="h-4 w-4 text-digital-green" />
          VIN ve plaka AES-256-GCM + HMAC-SHA256 ile korunur.
        </span>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-electric px-6 text-sm font-bold text-white transition hover:bg-electric-dark disabled:opacity-60"
        >
          {loading ? "Şifreleniyor..." : "Aracı Kaydet"}
        </button>
      </div>
    </form>
  );
}
