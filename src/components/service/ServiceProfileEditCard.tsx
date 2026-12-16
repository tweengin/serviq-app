"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, ChevronUp, MapPin, Save } from "lucide-react";
import { getDistrictsByCity, TR_CITIES } from "@/data/tr-locations";
import {
  formatTrMobileInput,
  isValidTrMobilePhone,
} from "@/lib/format-validation";

export function ServiceProfileEditCard({
  initialName,
  initialCity,
  initialDistrict,
  initialPhone,
  initialAddress,
}: {
  initialName: string;
  initialCity: string;
  initialDistrict: string;
  initialPhone: string;
  initialAddress: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [name, setName] = useState(initialName);
  const [city, setCity] = useState(initialCity || "İstanbul");
  const [district, setDistrict] = useState(initialDistrict || "");
  const [phone, setPhone] = useState(
    initialPhone ? formatTrMobileInput(initialPhone) : ""
  );
  const [address, setAddress] = useState(initialAddress || "");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const availableDistricts = getDistrictsByCity(city);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (name.trim().length < 2) {
      setError("Servis adı en az 2 karakter olmalıdır.");
      return;
    }
    if (!city || !district) {
      setError("Lütfen listeden İl ve İlçe seçiniz.");
      return;
    }
    if (phone.trim() && !isValidTrMobilePhone(phone)) {
      setError(
        "Servis telefonu 05 ile başlayan tam 11 hane olmalıdır (örn. 0532 123 45 67)."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/service/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          city,
          district,
          phone: phone.trim() || null,
          address: address.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Servis profili güncellenemedi.");
        return;
      }
      setSuccess("Servis profili ve konum bilgileri güncellendi.");
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-14 w-full items-center justify-between gap-3 px-5 py-3.5 text-left"
      >
        <div className="flex items-center gap-2.5">
          <MapPin className="h-5 w-5 text-electric" />
          <div>
            <h2 className="text-sm font-extrabold text-navy">
              Servis Profili &amp; Konum Düzenle
            </h2>
            <p className="text-xs font-medium text-slate-muted">
              {initialDistrict}, {initialCity}
              {initialPhone ? ` • ${formatTrMobileInput(initialPhone)}` : ""}
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="h-5 w-5 text-slate-muted" />
        ) : (
          <ChevronDown className="h-5 w-5 text-slate-muted" />
        )}
      </button>

      {open && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 border-t border-slate-100 p-5"
        >
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-digital-green/30 bg-digital-green/10 px-4 py-2.5 text-xs font-bold text-navy">
              <CheckCircle2 className="h-4 w-4 text-digital-green" />
              <span>{success}</span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-navy">
                Servis İşletme Adı
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-bold text-navy">
                  Servis Telefonu (Opsiyonel)
                </label>
                {phone.trim().length > 0 && (
                  <span
                    className={`text-[11px] font-bold ${
                      isValidTrMobilePhone(phone)
                        ? "text-digital-green"
                        : "text-[#EF4444]"
                    }`}
                  >
                    {isValidTrMobilePhone(phone)
                      ? "11 Hane ✓"
                      : "05XX XXX XX XX"}
                  </span>
                )}
              </div>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={14}
                value={phone}
                onChange={(e) => setPhone(formatTrMobileInput(e.target.value))}
                placeholder="05XX XXX XX XX"
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">İl</label>
              <select
                required
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setDistrict("");
                }}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              >
                <option value="">İl seçin...</option>
                {TR_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">İlçe</label>
              <select
                required
                disabled={!city}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none disabled:bg-slate-100"
              >
                <option value="">
                  {city ? "İlçe seçin..." : "Önce il seçin"}
                </option>
                {availableDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-navy">
                Açık Adres (Opsiyonel)
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Sanayi sitesi, blok / no..."
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy focus:border-electric focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-xs font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Kaydediliyor..." : "Servis Bilgilerini Kaydet"}
          </button>
        </form>
      )}
    </section>
  );
}
