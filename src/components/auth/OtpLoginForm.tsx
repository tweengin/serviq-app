"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Car,
  CheckCircle2,
  KeyRound,
  Phone,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { getDistrictsByCity, TR_CITIES } from "@/data/tr-locations";
import {
  formatTrMobileInput,
  isValidTrMobilePhone,
} from "@/lib/format-validation";

interface OtpLoginFormProps {
  initialIntent: "owner" | "service";
  showDevHelpers: boolean;
}

const PILOT_ACCOUNTS = [
  { label: "Süper Admin", phone: "0500 000 00 01", roleHint: "Platform Yönetimi" },
  { label: "Şentürk Oto Servis", phone: "0532 000 00 02", roleHint: "Pro 90 Gün Pilot" },
  { label: "Anadolu Basic Oto", phone: "0532 000 00 04", roleHint: "Basic Paket Testi" },
  { label: "Araç Sahibi", phone: "0532 000 00 03", roleHint: "Müşteri Paneli" },
] as const;

export function OtpLoginForm({
  initialIntent,
  showDevHelpers,
}: OtpLoginFormProps) {
  const router = useRouter();

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phoneInput, setPhoneInput] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [isNewUser, setIsNewUser] = useState(false);

  const [code, setCode] = useState("");
  const [regRole, setRegRole] = useState<"OWNER" | "SERVICE_ADMIN">(
    initialIntent === "service" ? "SERVICE_ADMIN" : "OWNER"
  );
  const [fullName, setFullName] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [city, setCity] = useState("İstanbul");
  const [district, setDistrict] = useState("Ümraniye");
  const [tier, setTier] = useState<"BASIC" | "PRO">("PRO");
  const availableDistricts = getDistrictsByCity(city);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!isValidTrMobilePhone(phoneInput)) {
      setError("Telefon numarası 05 ile başlayan tam 11 hane olmalıdır.");
      return;
    }
    setLoading(true);

    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneInput }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Doğrulama kodu gönderilemedi.");
        return;
      }

      setNormalizedPhone(data.phone);
      setIsNewUser(Boolean(data.isNewUser));
      setStep("otp");
      setInfo(
        "6 haneli OTP kodu oluşturuldu. Lokal test için sunucu terminalindeki kodu girin."
      );
    } catch {
      setError("Sunucu ile bağlantı kurulamadı.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload: Record<string, unknown> = {
        phone: normalizedPhone || phoneInput,
        code,
      };

      if (isNewUser) {
        payload.registration =
          regRole === "SERVICE_ADMIN"
            ? {
                role: "SERVICE_ADMIN",
                fullName,
                serviceName,
                city,
                district,
                tier,
              }
            : {
                role: "OWNER",
                fullName,
              };
      }

      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Kod doğrulanamadı.");
        return;
      }

      router.push(data.redirectTo || "/panel");
      router.refresh();
    } catch {
      setError("Doğrulama isteği başarısız oldu.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {info && (
        <div className="rounded-2xl border border-digital-green/30 bg-digital-green/10 px-4 py-3 text-xs font-semibold text-navy">
          {info}
        </div>
      )}

      {step === "phone" ? (
        <form onSubmit={handleRequestOtp} className="space-y-4">
          <div>
            <label
              htmlFor="phone-input"
              className="block text-sm font-bold text-navy"
            >
              Cep Telefonu Numarası
            </label>
            <div className="relative mt-2">
              <Phone className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-muted" />
              <input
                id="phone-input"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                maxLength={14}
                required
                placeholder="05XX XXX XX XX"
                value={phoneInput}
                onChange={(e) =>
                  setPhoneInput(formatTrMobileInput(e.target.value))
                }
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-12 pr-4 font-mono text-base font-semibold text-navy placeholder:text-slate-400 focus:border-electric focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs font-medium text-slate-muted">
              Kayıtlı hesabınız varsa rolünüze otomatik yönlendirilirsiniz.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-electric px-5 text-base font-bold text-white transition hover:bg-electric-dark disabled:opacity-60"
          >
            <KeyRound className="h-5 w-5" />
            {loading ? "Kod Hazırlanıyor..." : "Doğrulama Kodu Gönder"}
          </button>

          {showDevHelpers && (
            <div className="rounded-2xl border border-slate-200 bg-cloud p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-muted">
                Lokal Test Hesapları (Tek Tık Doldur)
              </p>
              <div className="mt-2.5 grid gap-2">
                {PILOT_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.phone}
                    type="button"
                    onClick={() => setPhoneInput(acc.phone)}
                    className="flex min-h-12 items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 text-left transition hover:border-electric"
                  >
                    <div>
                      <p className="text-xs font-bold text-navy">{acc.label}</p>
                      <p className="text-[11px] font-medium text-slate-muted">
                        {acc.roleHint}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-electric">
                      {acc.phone}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-cloud px-4 py-3">
            <div>
              <p className="text-xs font-medium text-slate-muted">Numara</p>
              <p className="font-mono text-sm font-bold text-navy">
                {normalizedPhone}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep("phone");
                setCode("");
                setError(null);
                setInfo(null);
              }}
              className="inline-flex min-h-12 items-center gap-1 px-2 text-xs font-bold text-electric"
            >
              <ArrowLeft className="h-4 w-4" />
              Değiştir
            </button>
          </div>

          <div>
            <label
              htmlFor="otp-code"
              className="block text-sm font-bold text-navy"
            >
              6 Haneli OTP Kodu
            </label>
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-center font-mono text-xl font-extrabold tracking-[0.35em] text-navy placeholder:tracking-normal placeholder:text-slate-300 focus:border-electric focus:outline-none"
            />
          </div>

          {isNewUser && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-cloud p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-navy">
                Yeni Hesap Bilgileri
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRegRole("OWNER")}
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition ${
                    regRole === "OWNER"
                      ? "border-electric bg-electric text-white"
                      : "border-slate-200 bg-white text-navy"
                  }`}
                >
                  <Car className="h-4 w-4" />
                  Araç Sahibi
                </button>
                <button
                  type="button"
                  onClick={() => setRegRole("SERVICE_ADMIN")}
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-bold transition ${
                    regRole === "SERVICE_ADMIN"
                      ? "border-navy bg-navy text-white"
                      : "border-slate-200 bg-white text-navy"
                  }`}
                >
                  <Wrench className="h-4 w-4" />
                  Oto Servis
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-navy">
                  {regRole === "SERVICE_ADMIN" ? "Yetkili Adı Soyadı" : "Adınız Soyadınız"}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Örn. Ahmet Yılmaz"
                  className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                />
              </div>

              {regRole === "SERVICE_ADMIN" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-navy">
                      Servis İşletme Adı
                    </label>
                    <input
                      type="text"
                      required
                      value={serviceName}
                      onChange={(e) => setServiceName(e.target.value)}
                      placeholder="Örn. Yıldız Oto Servis"
                      className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-navy">İl</label>
                      <select
                        required
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          setDistrict("");
                        }}
                        className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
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
                        className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none disabled:bg-slate-100"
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
                  </div>

                  <div>
                    <p className="text-xs font-bold text-navy">Paket Seçimi</p>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTier("PRO")}
                        className={`flex min-h-12 flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition ${
                          tier === "PRO"
                            ? "border-electric bg-electric/10 text-navy"
                            : "border-slate-200 bg-white text-slate-muted"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-electric">
                          <Sparkles className="h-3.5 w-3.5" />
                          Pro (90 Gün Ücretsiz)
                        </span>
                        <span className="text-[11px] font-medium text-slate-muted">
                          Deneme sonrası admin onaylı
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTier("BASIC")}
                        className={`flex min-h-12 flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition ${
                          tier === "BASIC"
                            ? "border-navy bg-navy/5 text-navy"
                            : "border-slate-200 bg-white text-slate-muted"
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-navy">
                          <CheckCircle2 className="h-3.5 w-3.5 text-digital-green" />
                          Basic (Ücretsiz)
                        </span>
                        <span className="text-[11px] font-medium text-slate-muted">
                          Temel iş emri akışı
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-digital-green px-5 text-base font-bold text-navy transition hover:brightness-95 disabled:opacity-60"
          >
            <ShieldCheck className="h-5 w-5" />
            {loading
              ? "Doğrulanıyor..."
              : isNewUser
              ? "Hesabı Oluştur ve Giriş Yap"
              : "Doğrula ve Giriş Yap"}
          </button>
        </form>
      )}
    </div>
  );
}
