"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Car,
  Home,
  ShieldAlert,
  User,
  Wrench,
  ArrowLeftRight,
} from "lucide-react";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { formatTrPhoneDisplay } from "@/lib/phone";

const NAV_ITEMS = [
  { href: "/panel", label: "Ana Sayfa", icon: Home },
  { href: "/araclarim", label: "Araçlarım", icon: Car },
  { href: "/servisler", label: "Servisler", icon: Wrench },
  { href: "/profil", label: "Profil", icon: User },
] as const;

export interface AppShellUser {
  fullName: string;
  phone: string | null;
  email?: string | null;
  role: "OWNER" | "SERVICE_ADMIN" | "PLATFORM_ADMIN";
}

export function AppShell({
  user,
  children,
}: {
  user: AppShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="bg-serviq-canvas min-h-screen text-navy lg:flex">
      {/* Desktop Left Deep Navy Sidebar */}
      <aside className="relative hidden overflow-hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:bg-navy lg:text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-electric/20 blur-3xl"
        />
        <div className="relative p-6">
          <Link href="/" className="block">
            <ServiqLogo variant="dark" showTagline />
          </Link>

          <nav className="mt-10 space-y-1.5" aria-label="Ana menü">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-semibold transition ${
                    isActive
                      ? "bg-electric text-white shadow-sm"
                      : "text-slate-300 hover:bg-navy-light hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="relative space-y-2 border-t border-white/10 p-4">
          <div className="rounded-xl bg-navy-light/70 px-3.5 py-2.5">
            <p className="truncate text-xs font-bold text-white">
              {user.fullName}
            </p>
            <p className="truncate font-mono text-[11px] text-slate-300">
              {user.phone
                ? formatTrPhoneDisplay(user.phone)
                : user.email ?? ""}
            </p>
          </div>

          {user.role === "PLATFORM_ADMIN" && (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/admin"
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-electric/20 px-2 text-xs font-bold text-white transition hover:bg-electric"
              >
                <ShieldAlert className="h-4 w-4" />
                Admin
              </Link>
              <Link
                href="/servis"
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-navy-light px-2 text-xs font-bold text-slate-200 transition hover:bg-electric hover:text-white"
              >
                <ArrowLeftRight className="h-4 w-4" />
                Servis
              </Link>
            </div>
          )}

          <LogoutButton variant="dark" className="w-full" />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Top Header (Mobile + Desktop — Deep Navy Unified) */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-white/10 bg-navy px-4 text-white sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <Link href="/" className="shrink-0">
              <ServiqLogo variant="dark" size="sm" />
            </Link>
            <div className="min-w-0 border-l border-white/15 pl-2.5">
              <p className="truncate text-xs font-extrabold text-white">
                {user.fullName}
              </p>
              <p className="truncate text-[10px] font-bold text-slate-300">
                {user.role === "PLATFORM_ADMIN"
                  ? "Süper Admin"
                  : "Araç Sahibi"}
              </p>
            </div>
          </div>
          <div className="hidden lg:block">
            <p className="text-sm font-semibold text-slate-300">
              Dijital Araç Geçmişi Ağı
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-white sm:inline-flex">
              {user.fullName}
            </span>
            <button
              type="button"
              aria-label="Bildirimler"
              className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:border-electric hover:bg-white/15"
            >
              <Bell className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 sm:px-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Fixed 4-Item Bottom Navigation (>= 48px touch targets) */}
      <nav
        aria-label="Alt navigasyon"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur pb-safe lg:hidden"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-bold transition ${
                  isActive ? "text-electric" : "text-slate-muted hover:text-navy"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
