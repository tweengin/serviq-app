import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { LEGAL_CONFIG } from "@/config/legal";

interface LegalPageShellProps {
  title: string;
  activeHref: "/yasal/kvkk" | "/yasal/kullanim-kosullari" | "/yasal/ucretlendirme";
  children: React.ReactNode;
}

const LEGAL_NAV = [
  { href: "/yasal/kvkk", label: "KVKK Aydınlatma Metni" },
  { href: "/yasal/kullanim-kosullari", label: "Kullanım Koşulları" },
  { href: "/yasal/ucretlendirme", label: "Ücretlendirme & PRO Koşulları" },
] as const;

export function LegalPageShell({
  title,
  activeHref,
  children,
}: LegalPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-cloud text-navy">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link href="/" className="shrink-0">
            <ServiqLogo variant="dark" size="sm" />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
            Ana Sayfa
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap gap-2">
          {LEGAL_NAV.map((item) => {
            const active = item.href === activeHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex min-h-10 items-center rounded-xl border px-3.5 text-xs font-bold transition ${
                  active
                    ? "border-navy bg-navy text-white"
                    : "border-slate-200 bg-white text-navy hover:border-electric"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <article className="serviq-card space-y-5 rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-digital-green/15 px-3 py-1 text-xs font-extrabold text-navy">
              <ShieldCheck className="h-4 w-4 text-digital-green" />
              Resmi Bilgilendirme
            </div>
            <span className="rounded-full border border-slate-200 bg-cloud px-3 py-1 font-mono text-[11px] font-bold text-slate-muted">
              Belge Sürümü: {LEGAL_CONFIG.documentVersion}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
            {title}
          </h1>

          <div className="space-y-4 text-sm font-medium leading-relaxed text-slate-700">
            {children}
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
