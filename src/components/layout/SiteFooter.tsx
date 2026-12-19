import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { LEGAL_CONFIG } from "@/config/legal";

interface SiteFooterProps {
  withBottomNavPadding?: boolean;
  rightSlot?: React.ReactNode;
}

export function SiteFooter({
  withBottomNavPadding = false,
  rightSlot,
}: SiteFooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-white text-navy">
      {/* Pilot & Test Sürümü Üst Bandı */}
      <div className="border-b border-amber-warn/30 bg-amber-warn/10 px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-start gap-2.5 text-xs font-semibold leading-relaxed text-navy">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-warn" />
          <p>
            <strong>Pilot &amp; Test Sürümü:</strong> SERVIQ şu anda kapalı
            pilot ve test aşamasındadır. Bu süreçte sistem ücretsiz sunulmakta
            olup, işlevsel testler sırasında teknik güncellemeler ve veri
            düzenlemeleri yapılabilir.
          </p>
        </div>
      </div>

      {/* Künye & Yasal Linkler */}
      <div
        className={`mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6 ${
          withBottomNavPadding ? "pb-24 lg:pb-8" : ""
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <nav
            aria-label="Yasal bağlantılar"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-electric"
          >
            <Link href="/yasal/kvkk" className="hover:underline">
              KVKK Aydınlatma Metni
            </Link>
            <Link href="/yasal/kullanim-kosullari" className="hover:underline">
              Kullanım Koşulları
            </Link>
            <Link href="/yasal/ucretlendirme" className="hover:underline">
              Ücretlendirme ve Abonelik Koşulları
            </Link>
          </nav>

          {rightSlot && <div className="shrink-0">{rightSlot}</div>}
        </div>

        <p className="border-t border-slate-100 pt-4 text-xs font-medium leading-relaxed text-slate-muted">
          {LEGAL_CONFIG.brandName} — {LEGAL_CONFIG.brandTagline} | İşletmeci /
          Veri Sorumlusu: {LEGAL_CONFIG.companyName} | Vergi Dairesi / No:{" "}
          {LEGAL_CONFIG.taxOffice} / {LEGAL_CONFIG.taxNumber} | MERSİS:{" "}
          {LEGAL_CONFIG.mersisNo} | Adres: {LEGAL_CONFIG.address} | İletişim:{" "}
          {LEGAL_CONFIG.email} | Sürüm: {LEGAL_CONFIG.documentVersion}
        </p>
      </div>
    </footer>
  );
}
