"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save } from "lucide-react";
import {
  formatTrMobileInput,
  isValidStrictEmail,
  isValidTrMobilePhone,
} from "@/lib/format-validation";

export function ProfileEditForm({
  initialFullName,
  initialEmail,
  initialPhoneDisplay,
}: {
  initialFullName: string;
  initialEmail: string;
  initialPhoneDisplay: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName);
  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState(
    initialPhoneDisplay ? formatTrMobileInput(initialPhoneDisplay) : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (fullName.trim().length < 2) {
      setError("Ad soyad en az 2 karakter olmalıdır.");
      return;
    }
    if (!isValidStrictEmail(email)) {
      setError("Geçerli bir e-posta adresi giriniz (örn. ad@alanadi.com).");
      return;
    }
    if (phone.trim() && !isValidTrMobilePhone(phone)) {
      setError(
        "Telefon numarası 05 ile başlayan tam 11 hane olmalıdır (örn. 0532 123 45 67)."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Profil güncellenemedi.");
        return;
      }
      setSuccess("Profil bilgileriniz güncellendi.");
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <h2 className="text-base font-extrabold text-navy">
        Hesap &amp; İletişim Bilgilerini Düzenle
      </h2>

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
          <label className="block text-xs font-bold text-navy">Ad Soyad</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">
            E-posta Adresi
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ad@alanadi.com"
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold text-navy">
              Cep Telefonu (Opsiyonel)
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
                  ? "11 Hane Geçerli ✓"
                  : "05XX XXX XX XX (11 hane)"}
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
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-xs font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        {saving ? "Kaydediliyor..." : "Bilgileri Güncelle"}
      </button>
    </form>
  );
}
