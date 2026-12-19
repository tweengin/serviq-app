import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Camera,
  CarFront,
  CheckCircle2,
  History,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquare,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ProcessStoryAnimation } from "@/components/home/ProcessStoryAnimation";
import { HeroShowcaseSlider } from "@/components/landing/HeroShowcaseSlider";
import { WhatsAppAdvisorFab } from "@/components/home/WhatsAppAdvisorFab";
import { AnnouncementBannerModal } from "@/components/layout/AnnouncementBannerModal";
import { getActiveAnnouncementForAudience } from "@/lib/announcements";
import { buildAdvisorWhatsAppUrl } from "@/lib/whatsapp-advisor";
import { RotatingText } from "@/components/bits/RotatingText";
import { ShinyText } from "@/components/bits/ShinyText";
import { SpotlightCard } from "@/components/bits/SpotlightCard";
import { StarBorder } from "@/components/bits/StarBorder";

function SocialLinks({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const btnClass =
    tone === "dark"
      ? "inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 transition hover:border-electric hover:bg-electric hover:text-white"
      : "inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-muted transition hover:border-electric hover:text-electric";

  return (
    <div className="flex items-center gap-2" aria-label="Sosyal medya">
      <a
        href="https://instagram.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="SERVIQ Instagram"
        className={btnClass}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      </a>
      <a
        href="https://x.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="SERVIQ X"
        className={btnClass}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </a>
      <a
        href="https://linkedin.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="SERVIQ LinkedIn"
        className={btnClass}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93zM6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37z" />
        </svg>
      </a>
      <a
        href="https://youtube.com"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="SERVIQ YouTube"
        className={btnClass}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      </a>
    </div>
  );
}

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const activeAnnouncement = await getActiveAnnouncementForAudience("LANDING");
  return (
    <div className="bg-serviq-canvas min-h-screen text-navy flex flex-col">
      {/* Authoritative Deep Navy Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy/95 text-white backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <ServiqLogo variant="dark" size="lg" showTagline />

          <nav className="hidden items-center gap-7 text-sm font-bold text-slate-300 md:flex">
            <a href="#nasil-calisir" className="transition hover:text-white">
              Nasıl Çalışır
            </a>
            <a href="#pro-avantajlar" className="transition hover:text-digital-green">
              Pro Avantajları
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden lg:block">
              <SocialLinks tone="dark" />
            </div>

            <Link
              href="/giris"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-electric-dark"
            >
              Giriş Yap
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 space-y-16 pb-20 sm:space-y-20">
        {/* Hero Section */}
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 sm:px-6 lg:grid-cols-12 lg:pt-14">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-digital-green/35 bg-white px-4 py-2 text-xs font-extrabold text-navy shadow-xs">
              <ShieldCheck className="h-4 w-4 text-digital-green" />
              Plaka ve Şase Gizli • Fotoğraf Kanıtlı Dijital Ağ
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-navy sm:text-5xl sm:leading-[1.08]">
              Akıllı Servis,
              <RotatingText
                texts={[
                  "Güvenli Yolculuk.",
                  "Doğrulanmış Geçmiş.",
                  "Gizlilik Odaklı Mimari.",
                ]}
                className="block text-electric"
              />
            </h1>

            <p className="max-w-lg text-base font-medium leading-relaxed text-slate-muted sm:text-lg">
              Aracınızın fotoğraf kanıtlı bakım geçmişi cebinizde; plaka ve şase
              bilginiz paylaşılmadan yalnızca serviste kamera ile açılan
              güvenli bakım ağı.
            </p>

            {/* Two Clear Primary Flows */}
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/giris?intent=owner"
                className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-electric px-6 py-3.5 text-base font-bold text-white shadow-md shadow-electric/20 transition hover:bg-electric-dark focus-visible:ring-2 focus-visible:ring-[#2457E6] active:scale-[0.99]"
              >
                <CarFront className="h-5 w-5" />
                Aracımı Takip Et
              </Link>

              <Link
                href="/giris?intent=service"
                className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-navy px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-navy/15 transition hover:bg-navy-light focus-visible:ring-2 focus-visible:ring-[#2457E6] active:scale-[0.99] sm:text-base"
              >
                <Wrench className="h-5 w-5 shrink-0" />
                Servis Hesabı Aç — 90 Gün Ücretsiz PRO
              </Link>
            </div>

            {/* 3 Micro Visual Trust Chips */}
            <div className="flex flex-wrap gap-2.5 pt-1 text-xs font-extrabold text-navy">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2">
                <ScanLine className="h-4 w-4 text-electric" />
                60 Sn Kayıt
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2">
                <Camera className="h-4 w-4 text-digital-green" />
                Fiziksel QR Yok
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2">
                <Lock className="h-4 w-4 text-navy" />
                AES-256 Şifreli
              </span>
            </div>
          </div>

          {/* Right 3-Slide Interactive Showcase Slider */}
          <div className="lg:col-span-6">
            <HeroShowcaseSlider />
          </div>
        </section>

        {/* Interactive 4-Step Process Animation (Mobile Swipe + Mascot) */}
        <section id="nasil-calisir" className="mx-auto max-w-6xl px-4 sm:px-6">
          <ProcessStoryAnimation />
        </section>

        {/* Simplified Journey Banner (Reduced Repetition) */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] border border-slate-200 bg-navy shadow-lg">
            <img
              src="/banners/journey-hero.jpg"
              alt="Daha Güvenli, Daha Akıllı Bir Yolculuk"
              className="h-64 w-full object-cover object-center sm:h-72"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/75 to-navy/25" />

            <div className="absolute inset-0 flex items-center p-6 sm:p-10">
              <div className="max-w-lg space-y-2.5 text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-xs">
                  <Sparkles className="h-3.5 w-3.5 text-digital-green" />
                  Türkiye&apos;nin Dijital Araç Ağı
                </span>
                <h2 className="text-2xl font-extrabold leading-tight sm:text-4xl">
                  Daha Güvenli, Daha Akıllı Bir Yolculuk.
                </h2>
                <p className="text-sm font-medium text-slate-200 sm:text-base">
                  Her bakım fotoğraf kanıtıyla kayıt altında; ikinci elde güven
                  veren şeffaf araç hafızası.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Streamlined 4-Card Visual PRO Overview */}
        <section id="pro-avantajlar" className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] bg-navy p-6 text-white shadow-xl sm:p-10">
            <img
              src="/banners/pro-workshop.jpg"
              alt="SERVIQ PRO Servis Vitrini"
              className="absolute inset-0 h-full w-full object-cover opacity-20"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-navy/95 via-navy/90 to-[#0B1321]/95" />

            <div className="relative space-y-8">
              {/* Section Header */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-electric px-4 py-1.5 text-xs font-extrabold text-white">
                    <Sparkles className="h-4 w-4" />
                    <ShinyText text="PRO PAKET • İLK 90 GÜN ÜCRETSİZ" />
                  </span>
                  <h2 className="text-2xl font-extrabold sm:text-3xl">
                    Üye Servisler İçin 4 Temel Güç
                  </h2>
                  <p className="text-sm font-medium text-slate-300">
                    Sade ekranlar, gereksiz karmaşa yok. Kart gerekmez.
                  </p>
                </div>

                <StarBorder color="#13B88A">
                  <Link
                    href="/giris?intent=service"
                    className="inline-flex min-h-12 items-center gap-2 rounded-[10px] bg-digital-green px-6 text-sm font-extrabold text-white shadow-lg transition hover:brightness-95 focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                  >
                    90 Gün Ücretsiz Pro Başlat
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </StarBorder>
              </div>

              {/* 4 Balanced Feature Cards */}
              <div className="grid gap-4 sm:grid-cols-2">
                <SpotlightCard
                  spotlightColor="rgba(36, 87, 230, 0.28)"
                  className="space-y-3 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-md"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-electric text-white">
                      <History className="h-5 w-5" />
                    </span>
                    <h3 className="text-base font-extrabold text-white">
                      Gelen Aracın Bakım Geçmişi
                    </h3>
                  </div>
                  <p className="text-sm font-medium text-slate-200">
                    Plaka ve şase gizli tutularak, yalnızca servise gelen aracın
                    izinli teknik bakım özeti açılır.
                  </p>
                </SpotlightCard>

                <SpotlightCard
                  spotlightColor="rgba(19, 184, 138, 0.24)"
                  className="space-y-3 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-md"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-digital-green text-white">
                      <BellRing className="h-5 w-5" />
                    </span>
                    <h3 className="text-base font-extrabold text-white">
                      Akıllı Hatırlatma &amp; WhatsApp
                    </h3>
                  </div>
                  <p className="text-sm font-medium text-slate-200">
                    12 ay / 15.000 km ve ortalama kullanım hesabıyla yaklaşan
                    bakımları tek tık WhatsApp ile hatırlatın.
                  </p>
                </SpotlightCard>

                <SpotlightCard
                  spotlightColor="rgba(245, 158, 11, 0.24)"
                  className="space-y-3 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-md"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-warn text-white">
                      <Megaphone className="h-5 w-5" />
                    </span>
                    <h3 className="text-base font-extrabold text-white">
                      Kampanya &amp; Sigorta Vitrini
                    </h3>
                  </div>
                  <p className="text-sm font-medium text-slate-200">
                    Bölge listesinde üst sırada çıkın; indirim kampanyaları ve
                    anlaşmalı kasko/sigorta rozetlerinizi ekleyin.
                  </p>
                </SpotlightCard>

                <SpotlightCard
                  spotlightColor="rgba(36, 87, 230, 0.28)"
                  className="space-y-3 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-md"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-electric text-white">
                      <MessageSquare className="h-5 w-5" />
                    </span>
                    <h3 className="text-base font-extrabold text-white">
                      Müşteri Mesaj &amp; Yorumları
                    </h3>
                  </div>
                  <p className="text-sm font-medium text-slate-200">
                    Fiyat/randevu soran sürücülere doğrudan yanıt verin ve
                    değerlendirmeleri servis adınıza cevaplayın.
                  </p>
                </SpotlightCard>
              </div>

              {/* Clean Basic vs PRO Strip */}
              <div className="grid gap-4 border-t border-white/15 pt-6 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 px-5 py-4">
                  <div>
                    <p className="text-sm font-extrabold text-white">
                      Basic (Ücretsiz)
                    </p>
                    <p className="text-xs text-slate-300">
                      Kendi kayıtların • Aylık özet rapor
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                    <CheckCircle2 className="h-3.5 w-3.5 text-digital-green" />
                    Başlangıç
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-digital-green bg-digital-green/20 px-5 py-4">
                  <div>
                    <p className="text-sm font-extrabold text-white">
                      Pro (90 Gün Ücretsiz)
                    </p>
                    <p className="text-xs text-slate-100">
                      Tüm modüller açık • Otomatik tahsilat yok
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildAdvisorWhatsAppUrl("landing_info")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 text-xs font-extrabold text-white transition hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-digital-green" />
                      WhatsApp Bilgi
                    </a>
                    <Link
                      href="/giris?intent=service"
                      className="inline-flex min-h-10 items-center rounded-xl bg-digital-green px-3.5 text-xs font-extrabold text-white focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                    >
                      Hemen Aç →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter rightSlot={<SocialLinks tone="light" />} />

      <AnnouncementBannerModal announcement={activeAnnouncement} />
      <WhatsAppAdvisorFab />
    </div>
  );
}
