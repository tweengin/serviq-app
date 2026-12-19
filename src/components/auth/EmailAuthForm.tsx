"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Car,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Sparkles,
  UserPlus,
  Wrench,
} from "lucide-react";
import { getDistrictsByCity, TR_CITIES } from "@/data/tr-locations";
import {
  formatTrMobileInput,
  isValidStrictEmail,
  isValidTrMobilePhone,
} from "@/lib/format-validation";

interface EmailAuthFormProps {
  initialMode: "login" | "register";
  initialRole: "OWNER" | "SERVICE_ADMIN";
  googleConfigured: boolean;
  oauthNotice?: string;
  claimToken?: string;
  showDevHelpers: boolean;
}

const PILOT_ACCOUNTS = [
  {
    label: "Araç Sahibi (Engin Çelik)",
    email: "engin@serviq.tr",
    roleHint: "Müşteri Paneli",
  },
  {
    label: "Şentürk Oto Servis",
    email: "info@senturkotopilot.tr",
    roleHint: "Pro 90 Gün Pilot",
  },
  {
    label: "Anadolu Basic Oto",
    email: "info@anadolubasic.tr",
    roleHint: "Basic Paket",
  },
  {
    label: "Süper Admin",
    email: "admin@serviq.tr",
    roleHint: "Platform Yönetimi",
  },
] as const;

const OAUTH_NOTICE_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google ile Giriş hazır; aktifleştirmek için .env dosyasına GOOGLE_CLIENT_ID ve GOOGLE_CLIENT_SECRET ekleyin. Şimdilik E-posta & Şifre ile giriş yapabilirsiniz.",
  oauth_failed:
    "Google ile giriş tamamlanamadı. Lütfen tekrar deneyin veya E-posta & Şifre ile devam edin.",
};

export function EmailAuthForm({
  initialMode,
  initialRole,
  googleConfigured,
  oauthNotice,
  claimToken,
  showDevHelpers,
}: EmailAuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">(initialMode);

  // Login fields
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register fields
  const [regRole, setRegRole] = useState<"OWNER" | "SERVICE_ADMIN">(initialRole);
  const [fullName, setFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [city, setCity] = useState("İstanbul");
  const [district, setDistrict] = useState("Ümraniye");
  const [tier, setTier] = useState<"BASIC" | "PRO">("PRO");
  const [acceptedServiceTerms, setAcceptedServiceTerms] = useState(false);
  const [acceptedOwnerTerms, setAcceptedOwnerTerms] = useState(false);
  const [ownerOptionalConsent, setOwnerOptionalConsent] = useState(false);
  const [ownerMarketingOptIn, setOwnerMarketingOptIn] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const noticeText = oauthNotice ? OAUTH_NOTICE_MESSAGES[oauthNotice] : null;
  const availableDistricts = getDistrictsByCity(city);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidStrictEmail(loginEmail)) {
      setError("Lütfen geçerli bir e-posta adresi giriniz.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          claimToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Giriş yapılamadı.");
        return;
      }
      router.push(data.redirectTo || "/panel");
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const acceptedTerms =
      regRole === "SERVICE_ADMIN" ? acceptedServiceTerms : acceptedOwnerTerms;

    if (!isValidStrictEmail(regEmail)) {
      setError("Lütfen geçerli bir e-posta adresi giriniz (örn. ad@alanadi.com).");
      return;
    }
    if (regPhone.trim() && !isValidTrMobilePhone(regPhone)) {
      setError(
        "Telefon numarası 05 ile başlayan tam 11 hane olmalıdır (örn. 0532 123 45 67)."
      );
      return;
    }
    if (regRole === "SERVICE_ADMIN" && (!city || !district)) {
      setError("Lütfen listeden İl ve İlçe seçiniz.");
      return;
    }
    if (!acceptedTerms) {
      setError("Devam etmek için zorunlu onay kutusunu işaretlemelisiniz.");
      return;
    }

    setLoading(true);

    try {
      const payload =
        regRole === "SERVICE_ADMIN"
          ? {
              role: "SERVICE_ADMIN",
              fullName,
              email: regEmail,
              password: regPassword,
              phone: regPhone,
              serviceName,
              city,
              district,
              tier,
              acceptedTerms: true,
              optionalConsent: false,
            }
          : {
              role: "OWNER",
              fullName,
              email: regEmail,
              password: regPassword,
              phone: regPhone,
              acceptedTerms: true,
              optionalConsent: ownerOptionalConsent,
              marketingOptIn: ownerMarketingOptIn,
              claimToken,
            };

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Üyelik oluşturulamadı.");
        return;
      }
      router.push(data.redirectTo || "/panel");
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-cloud p-1">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`min-h-11 rounded-xl text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6] ${
            mode === "login"
              ? "bg-navy text-white shadow-xs"
              : "text-slate-muted hover:text-navy"
          }`}
        >
          Giriş Yap
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError(null);
          }}
          className={`min-h-11 rounded-xl text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6] ${
            mode === "register"
              ? "bg-navy text-white shadow-xs"
              : "text-slate-muted hover:text-navy"
          }`}
        >
          Üye Ol
        </button>
      </div>

      {/* Social OAuth Button (Google) */}
      <div>
        <a
          href="/api/auth/oauth/google"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-navy transition hover:border-electric focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
            />
          </svg>
          <span>Google ile Devam Et</span>
        </a>
      </div>

      <div className="relative flex items-center justify-center">
        <span className="absolute inset-x-0 h-px bg-slate-200" />
        <span className="relative bg-white px-3 text-[11px] font-bold uppercase tracking-wider text-slate-muted">
          veya E-posta ile
        </span>
      </div>

      {claimToken && (
        <div
          role="status"
          className="flex min-w-0 items-start gap-2 rounded-2xl border border-digital-green/40 bg-digital-green/15 px-4 py-3 text-xs font-bold text-navy"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-digital-green" />
          <span className="min-w-0 break-words">
            Servis bakım kaydınız hazır — ücretsiz giriş veya üyelik
            tamamlandığında aracınız hesabınıza otomatik olarak bağlanacaktır.
          </span>
        </div>
      )}

      {noticeText && (
        <div
          role="status"
          className="min-w-0 break-words rounded-2xl border border-amber-warn/40 bg-amber-warn/10 px-4 py-3 text-xs font-semibold text-navy"
        >
          {noticeText}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="min-w-0 break-words rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700"
        >
          {error}
        </div>
      )}

      {mode === "login" ? (
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-bold text-navy"
            >
              E-posta Adresi
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                placeholder="ornek@serviq.tr"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-bold text-navy"
            >
              Şifre
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white transition hover:bg-electric-dark disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            {loading ? "Giriş Yapılıyor..." : "Giriş Yap"}
          </button>

          {showDevHelpers && (
            <div className="rounded-2xl border border-slate-200 bg-cloud p-4">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-muted">
                  Pilot Test Hesapları (Tek Tık Doldur)
                </p>
                <span className="font-mono text-[11px] font-bold text-navy">
                  Şifre: Serviq2026!
                </span>
              </div>
              <div className="mt-2.5 grid gap-2">
                {PILOT_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setLoginEmail(acc.email);
                      setLoginPassword("Serviq2026!");
                    }}
                    className="flex min-h-12 items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 text-left transition hover:border-electric"
                  >
                    <div>
                      <p className="text-xs font-bold text-navy">{acc.label}</p>
                      <p className="text-[11px] font-medium text-slate-muted">
                        {acc.roleHint}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-electric">
                      {acc.email}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={handleRegister} className="space-y-3.5">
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
              {regRole === "SERVICE_ADMIN"
                ? "Yetkili Adı Soyadı"
                : "Adınız Soyadınız"}
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Örn. Ahmet Yılmaz"
              className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-navy">
                E-posta
              </label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="servis@ornek.tr"
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">
                Şifre (En az 6 hane)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="••••••"
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-bold text-navy">
                Telefon (Opsiyonel — İleride WhatsApp/OTP için)
              </label>
              {regPhone.trim().length > 0 && (
                <span
                  className={`text-[11px] font-bold ${
                    isValidTrMobilePhone(regPhone)
                      ? "text-digital-green"
                      : "text-[#EF4444]"
                  }`}
                >
                  {isValidTrMobilePhone(regPhone)
                    ? "11 Hane ✓"
                    : "05XX XXX XX XX"}
                </span>
              )}
            </div>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={14}
              value={regPhone}
              onChange={(e) => setRegPhone(formatTrMobileInput(e.target.value))}
              placeholder="05XX XXX XX XX"
              className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-semibold text-navy focus:border-electric focus:outline-none"
            />
          </div>

          {regRole === "SERVICE_ADMIN" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-cloud p-3.5">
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
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-navy">İl</label>
                  <select
                    required
                    value={city}
                    onChange={(e) => {
                      const nextCity = e.target.value;
                      setCity(nextCity);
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
                  <label className="block text-xs font-bold text-navy">
                    İlçe
                  </label>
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
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTier("PRO")}
                  className={`flex min-h-12 flex-col items-start justify-center rounded-xl border px-3 py-2 text-left ${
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
                    Pilot tam yetki
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setTier("BASIC")}
                  className={`flex min-h-12 flex-col items-start justify-center rounded-xl border px-3 py-2 text-left ${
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
                    Temel iş emri
                  </span>
                </button>
              </div>

              {/* Service Package Info Box */}
              <div className="rounded-xl border border-electric/25 bg-white p-3 text-[11px] font-medium leading-relaxed text-slate-700">
                <strong className="text-navy">Paket Bilgilendirmesi:</strong>{" "}
                PRO servis paketi ilk 90 gün boyunca ücretsiz deneme olarak
                tanımlanır; pilot/test döneminde ve deneme süresince hiçbir
                ücret tahsil edilmez. Süre dolduğunda onayınız olmadan otomatik
                ödeme alınmaz; hesabınız ücretsiz Basic pakete geçer veya
                dilediğiniz zaman güncel aylık tarife üzerinden PRO aboneliğe
                geçebilirsiniz.
              </div>
            </div>
          )}

          {/* Mandatory & Optional Consent Checkboxes */}
          {regRole === "SERVICE_ADMIN" ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200 bg-cloud p-3.5 text-xs font-medium leading-relaxed text-navy">
              <input
                type="checkbox"
                checked={acceptedServiceTerms}
                onChange={(e) => setAcceptedServiceTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-electric"
              />
              <span>
                <Link
                  href="/yasal/kullanim-kosullari"
                  target="_blank"
                  className="font-bold text-electric underline"
                >
                  Kullanım Koşullarını
                </Link>
                ,{" "}
                <Link
                  href="/yasal/kvkk"
                  target="_blank"
                  className="font-bold text-electric underline"
                >
                  KVKK Aydınlatma Metnini
                </Link>
                ,{" "}
                <Link
                  href="/yasal/ucretlendirme"
                  target="_blank"
                  className="font-bold text-electric underline"
                >
                  Ücretlendirme Koşullarını
                </Link>{" "}
                ve sistemin şu an Pilot/Test aşamasında olduğunu okudum; servis
                ekranında araç sahiplerine ait plaka/şase ve kişisel verileri
                saklamamayı kabul ediyorum.{" "}
                <strong className="text-[#EF4444]">(Zorunlu)</strong>
              </span>
            </label>
          ) : (
            <div className="space-y-2.5">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200 bg-cloud p-3.5 text-xs font-medium leading-relaxed text-navy">
                <input
                  type="checkbox"
                  checked={acceptedOwnerTerms}
                  onChange={(e) => setAcceptedOwnerTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-electric"
                />
                <span>
                  <Link
                    href="/yasal/kullanim-kosullari"
                    target="_blank"
                    className="font-bold text-electric underline"
                  >
                    Kullanım Koşullarını
                  </Link>{" "}
                  ve{" "}
                  <Link
                    href="/yasal/kvkk"
                    target="_blank"
                    className="font-bold text-electric underline"
                  >
                    KVKK Aydınlatma Metnini
                  </Link>{" "}
                  okudum; platformun şu an Pilot/Test aşamasında olduğunu kabul
                  ediyorum. (Araç sahipleri için standart kullanım ücretsizdir.){" "}
                  <strong className="text-[#EF4444]">(Zorunlu)</strong>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs font-medium leading-relaxed text-slate-700">
                <input
                  type="checkbox"
                  checked={ownerOptionalConsent}
                  onChange={(e) => setOwnerOptionalConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-digital-green"
                />
                <span>
                  <strong>Hizmet ve Geri Çağırma Bildirimleri + Ortak Havuz:</strong>{" "}
                  Aracımın teknik bakım geçmişinin (adım, telefonum, plaka ve
                  şase numaram gizli tutularak) yalnızca serviste görüntülenmesine
                  ve işlem yapmış servisin bakım bitti, hatırlatma veya geri
                  çağırma bildirimleri göndermesine izin veriyorum.{" "}
                  <span className="rounded bg-cloud px-1.5 py-0.5 text-[10px] font-bold text-slate-muted">
                    İsteğe Bağlı
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs font-medium leading-relaxed text-slate-700">
                <input
                  type="checkbox"
                  checked={ownerMarketingOptIn}
                  onChange={(e) => setOwnerMarketingOptIn(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-electric"
                />
                <span>
                  <strong>Kampanya ve Ticari İleti İzni (İYS):</strong> İndirim
                  kuponları, sezonluk fırsatlar ve tanıtım amaçlı ticari
                  elektronik iletiler almayı kabul ediyorum.{" "}
                  <span className="rounded bg-cloud px-1.5 py-0.5 text-[10px] font-bold text-slate-muted">
                    İsteğe Bağlı • Varsayılan Kapalı
                  </span>
                </span>
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              !(regRole === "SERVICE_ADMIN"
                ? acceptedServiceTerms
                : acceptedOwnerTerms)
            }
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-digital-green px-5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            {loading ? "Hesap Oluşturuluyor..." : "Ücretsiz Hesap Oluştur"}
          </button>
        </form>
      )}
    </div>
  );
}
