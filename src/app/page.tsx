import Link from "next/link";
import {
  ArrowRight,
  Award,
  BarChart3,
  BellRing,
  CalendarClock,
  Camera,
  CheckCircle2,
  History,
  Lock,
  MessageCircle,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { ServiqLogo } from "@/components/brand/ServiqLogo";

export default function LandingPage() {
  return (
    <div className="bg-serviq-canvas min-h-screen text-navy flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <ServiqLogo variant="light" showTagline />

          <nav className="hidden items-center gap-6 text-sm font-bold text-slate-muted md:flex">
            <a href="#nasil-calisir" className="transition hover:text-navy">
              Nasıl Çalışır
            </a>
            <a href="#pro-avantajlar" className="transition hover:text-electric">
              Pro Avantajları
            </a>
          </nav>

          <Link
            href="/giris"
            className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-navy shadow-xs transition hover:border-electric hover:text-electric"
          >
            Giriş Yap
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="flex-1 space-y-12 pb-12 sm:space-y-16">
        {/* Hero Section */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 sm:px-6 lg:grid-cols-12 lg:pt-14">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-digital-green/35 bg-white/90 px-3.5 py-1.5 text-xs font-extrabold text-navy shadow-xs">
              <ShieldCheck className="h-4 w-4 text-digital-green" />
              Sıfır Bilgi • Fotoğraf Kanıtlı Ağ
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-navy sm:text-5xl sm:leading-[1.08]">
              Akıllı Servis,
              <span className="block text-electric">Güvenli Yolculuk.</span>
            </h1>

            <p className="max-w-lg text-base font-medium leading-relaxed text-slate-muted sm:text-lg">
              Aracınızın doğrulanmış bakım geçmişi cebinizde; plaka ve şase
              veriniz paylaşılmadan yalnızca kapıda kamera ile açılan güvenli
              servis deneyimi.
            </p>

            {/* Two Primary CTAs */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/giris?intent=owner"
                className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-electric px-6 py-3.5 text-base font-bold text-white shadow-md shadow-electric/20 transition hover:bg-electric-dark active:scale-[0.99]"
              >
                <ShieldCheck className="h-5 w-5" />
                Aracımı Takip Et
              </Link>

              <Link
                href="/giris?intent=service"
                className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-navy px-6 py-3.5 text-base font-bold text-white shadow-md shadow-navy/15 transition hover:bg-navy-light active:scale-[0.99]"
              >
                <Wrench className="h-5 w-5" />
                Servis Hesabı Aç
              </Link>
            </div>

            {/* 3 Micro Visual Trust Chips */}
            <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold text-navy">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5">
                <ScanLine className="h-3.5 w-3.5 text-electric" />
                60 Sn Kayıt
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5">
                <Camera className="h-3.5 w-3.5 text-digital-green" />
                Fiziksel QR Yok
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5">
                <Lock className="h-3.5 w-3.5 text-navy" />
                AES-256 Şifreli
              </span>
            </div>
          </div>

          {/* Right Studio Mobile Showcase Card (matching reference design) */}
          <div className="lg:col-span-6">
            <div className="serviq-card overflow-hidden rounded-[2rem] border border-slate-200/90 bg-white">
              <div className="relative bg-gradient-to-b from-[#DCEBFF] via-[#EFF5FF] to-white px-6 pt-5 pb-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-slate-muted">
                    2022 • Hatchback
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-digital-green px-3 py-1 text-xs font-extrabold text-white shadow-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Doğrulandı
                  </span>
                </div>

                <div className="mx-auto mt-2 flex h-44 max-w-sm items-center justify-center sm:h-52">
                  <img
                    src="/vehicles/hatchback.png"
                    alt="SERVIQ Stüdyo Araç Görünümü"
                    className="h-full w-full object-contain drop-shadow-[0_14px_18px_rgba(16,26,43,0.16)]"
                  />
                </div>
              </div>

              <div className="space-y-4 px-6 pb-6 pt-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xl font-extrabold text-navy">
                      Volkswagen Golf
                    </p>
                    <p className="text-xs font-semibold text-slate-muted">
                      34 *** 26 • 54.200 km
                    </p>
                  </div>
                  <span className="rounded-xl bg-electric/10 px-3 py-1.5 text-xs font-extrabold text-electric">
                    %100 Kanıtlı
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-amber-warn/35 bg-amber-warn/10 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <CalendarClock className="h-5 w-5 text-amber-warn" />
                    <div>
                      <p className="text-[11px] font-bold uppercase text-slate-muted">
                        Sonraki Bakım
                      </p>
                      <p className="text-sm font-extrabold text-navy">
                        60.000 km Periyodik Bakım
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-amber-warn px-2.5 py-1 text-[11px] font-extrabold text-white">
                    5.800 km
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl border border-slate-100 bg-cloud px-3.5 py-2.5">
                    <p className="text-xs font-extrabold text-navy">
                      Yağ &amp; Filtre
                    </p>
                    <p className="text-[11px] font-semibold text-digital-green">
                      ✓ Kadran Kanıtlı
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-cloud px-3.5 py-2.5">
                    <p className="text-xs font-extrabold text-navy">
                      Fren Sistemi
                    </p>
                    <p className="text-[11px] font-semibold text-electric">
                      ✓ Yetkili Servis
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Visual "Basit ve İşlevsel" Flow */}
        <section id="nasil-calisir" className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                step: "01",
                icon: ScanLine,
                title: "Kamerayla Okut",
                tag: "Plaka/VIN kapıda eşleşir",
                color: "bg-electric text-white",
              },
              {
                step: "02",
                icon: Camera,
                title: "Kadranı Çek & Kaydet",
                tag: "60 saniyede kanıtlı işlem",
                color: "bg-navy text-white",
              },
              {
                step: "03",
                icon: MessageCircle,
                title: "Tek Tık Paylaş",
                tag: "WhatsApp özeti & gizlilik izni",
                color: "bg-digital-green text-white",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="serviq-card flex items-center gap-4 rounded-3xl border border-slate-200/80 bg-white p-5"
                >
                  <div
                    className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${item.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-muted">
                      Adım {item.step}
                    </p>
                    <h2 className="text-base font-extrabold text-navy">
                      {item.title}
                    </h2>
                    <p className="text-xs font-medium text-slate-muted">
                      {item.tag}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Cinematic Highway Journey Banner */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] border border-slate-200 bg-navy shadow-lg">
            <img
              src="/banners/journey-hero.jpg"
              alt="Daha Güvenli, Daha Akıllı Bir Yolculuk"
              className="h-80 w-full object-cover object-center sm:h-96"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/70 to-navy/20" />

            <div className="absolute inset-0 flex flex-col justify-between p-6 sm:p-10">
              <div className="max-w-lg space-y-2 text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-xs">
                  <Sparkles className="h-3.5 w-3.5 text-digital-green" />
                  Türkiye&apos;nin Dijital Araç Ağı
                </span>
                <h2 className="text-2xl font-extrabold leading-tight sm:text-4xl">
                  Daha Güvenli, Daha Akıllı Bir Yolculuk.
                </h2>
                <p className="text-xs font-medium text-slate-200 sm:text-sm">
                  Basit arayüz, yüksek güven: araç değerinizi belgeyle koruyun.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {[
                  { icon: ShieldCheck, label: "Güvenli Paylaşım" },
                  { icon: History, label: "Tam Bakım Geçmişi" },
                  { icon: Wrench, label: "Servis Ağı" },
                  { icon: CalendarClock, label: "Akıllı Hatırlatma" },
                  { icon: Award, label: "Yetkili Doğrulama" },
                ].map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.label}
                      className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 text-xs font-bold text-white backdrop-blur-md"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-digital-green" />
                      <span className="truncate">{feat.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Visual PRO Advantage Showcase */}
        <section id="pro-avantajlar" className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] bg-navy text-white shadow-xl">
            <img
              src="/banners/pro-workshop.jpg"
              alt="SERVIQ PRO Servis Deneyimi"
              className="absolute inset-0 h-full w-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-br from-navy/95 via-navy/85 to-electric/45" />

            <div className="relative space-y-8 p-6 sm:p-10">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-electric px-3.5 py-1 text-xs font-extrabold text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                    PRO PAKET • İLK 90 GÜN ÜCRETSİZ
                  </span>
                  <h2 className="text-2xl font-extrabold sm:text-3xl">
                    Servisiniz İçin Görünür Güven ve Tam Kontrol
                  </h2>
                </div>

                <Link
                  href="/giris?intent=service"
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-digital-green px-5 text-sm font-extrabold text-white shadow transition hover:brightness-95"
                >
                  90 Gün Ücretsiz Pro Başlat
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              {/* 5 Visual PRO Tiles */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {[
                  {
                    icon: History,
                    title: "Tam Ağ Geçmişi",
                    tag: "Diğer servis kayıtları açık",
                  },
                  {
                    icon: MessageCircle,
                    title: "WhatsApp Onayı",
                    tag: "Servis adınızla özet linki",
                  },
                  {
                    icon: BarChart3,
                    title: "Canlı Raporlar",
                    tag: "Günlük / Haftalık / Aylık",
                  },
                  {
                    icon: BellRing,
                    title: "İzinli Geri Çağırma",
                    tag: "Bakım zamanı tek tık davet",
                  },
                  {
                    icon: Award,
                    title: "Üst Sıra PRO Vitrin",
                    tag: "Sigorta & yorum rozeti",
                  },
                ].map((pro) => {
                  const Icon = pro.icon;
                  return (
                    <div
                      key={pro.title}
                      className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md"
                    >
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-electric text-white">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-3 text-sm font-extrabold text-white">
                        {pro.title}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-slate-200">
                        {pro.tag}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Minimal Basic vs Pro Visual Bar */}
              <div className="grid gap-3 border-t border-white/15 pt-5 sm:grid-cols-2">
                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs">
                  <div>
                    <p className="font-extrabold text-white">Basic (Ücretsiz)</p>
                    <p className="text-slate-300">
                      Kamera/OCR iş emri • Yalnızca kendi kayıtları • Aylık özet
                    </p>
                  </div>
                  <span className="rounded-full bg-white/15 px-3 py-1 font-bold text-white">
                    Başlangıç
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-digital-green/50 bg-digital-green/15 px-4 py-3 text-xs">
                  <div>
                    <p className="font-extrabold text-white">
                      Pro (İlk 90 Gün Ücretsiz)
                    </p>
                    <p className="text-slate-100">
                      Tam geçmiş • WhatsApp onay linki • Günlük rapor • Geri
                      çağırma
                    </p>
                  </div>
                  <span className="rounded-full bg-digital-green px-3 py-1 font-extrabold text-white">
                    Önerilen
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs font-medium text-slate-muted">
        SERVIQ © 2026 — Akıllı Servis, Güvenli Yolculuk
      </footer>
    </div>
  );
}
