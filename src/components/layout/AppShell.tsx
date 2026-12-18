"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  Car,
  Check,
  Home,
  MessageSquare,
  ShieldAlert,
  Star,
  User,
  Wrench,
  ArrowLeftRight,
  X,
} from "lucide-react";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { formatTrPhoneDisplay } from "@/lib/phone";

export interface OwnerNotificationItem {
  id: string;
  kind: "message" | "review";
  serviceName: string;
  title: string;
  customerText: string;
  serviceReply: string;
  repliedAt: string;
  isUnread: boolean;
}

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

const EMPTY_NOTIFICATIONS: OwnerNotificationItem[] = [];

export function AppShell({
  user,
  notifications = EMPTY_NOTIFICATIONS,
  children,
}: {
  user: AppShellUser;
  notifications?: OwnerNotificationItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [locallyReadKeys, setLocallyReadKeys] = useState<string[]>([]);
  const [allReadLocally, setAllReadLocally] = useState(false);
  const bellContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    function onDocClick(e: MouseEvent) {
      if (
        bellContainerRef.current &&
        !bellContainerRef.current.contains(e.target as Node)
      ) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [notifOpen]);

  const items = notifications.map((n) => ({
    ...n,
    isUnread: allReadLocally
      ? false
      : n.isUnread && !locallyReadKeys.includes(`${n.kind}:${n.id}`),
  }));

  const unreadCount = items.filter((n) => n.isUnread).length;

  async function markNotifRead(
    kind: "message" | "review" | "all",
    id?: string
  ) {
    if (kind === "all") {
      setAllReadLocally(true);
    } else if (id) {
      const key = `${kind}:${id}`;
      setLocallyReadKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    }

    await fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id }),
    });
    router.refresh();
  }

  const activeBase = pendingHref ?? pathname;

  return (
    <div className="bg-serviq-canvas min-h-screen overflow-x-clip text-navy lg:flex">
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
                activeBase === item.href || activeBase.startsWith(`${item.href}/`);
              const isPending = pendingHref === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => {
                    if (pathname !== item.href) setPendingHref(item.href);
                  }}
                  className={`flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-semibold transition ${
                    isActive
                      ? "bg-electric text-white shadow-sm"
                      : "text-slate-300 hover:bg-navy-light hover:text-white"
                  }`}
                >
                  <Icon className={`h-5 w-5 shrink-0 ${isPending ? "animate-pulse" : ""}`} />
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
      <div className="flex min-h-screen min-w-0 max-w-full flex-1 flex-col lg:pl-64">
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

          <div ref={bellContainerRef} className="relative flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-white sm:inline-flex">
              {user.fullName}
            </span>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label={`Bildirimler${unreadCount > 0 ? ` (${unreadCount} okunmamış)` : ""}`}
              className="relative inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:border-electric hover:bg-white/15"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[#EF4444] px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow-sm ring-2 ring-navy">
                  {unreadCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="fixed inset-x-3 top-[68px] z-40 max-h-[75vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-4 text-navy shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-14 sm:w-96"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-sm font-extrabold text-navy">
                        Servis Yanıtları
                      </p>
                      <p className="text-[11px] font-medium text-slate-muted">
                        {unreadCount > 0
                          ? `${unreadCount} okunmamış yeni yanıtınız var`
                          : "Tüm servis yanıtları"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markNotifRead("all")}
                          className="rounded-lg bg-electric/10 px-2.5 py-1.5 text-[11px] font-extrabold text-electric hover:bg-electric hover:text-white"
                        >
                          Tümünü Oku
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label="Kapat"
                        className="rounded-lg p-1.5 text-slate-muted hover:bg-cloud"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {items.length === 0 ? (
                    <div className="py-6 text-center text-xs font-medium text-slate-muted">
                      Henüz servis yanıtı yok.{" "}
                      <Link
                        href="/servisler"
                        onClick={() => setNotifOpen(false)}
                        className="font-bold text-electric underline"
                      >
                        Servislere soru sorun →
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {items.map((n) => (
                        <div
                          key={`${n.kind}-${n.id}`}
                          className={`rounded-2xl border p-3 text-xs ${
                            n.isUnread
                              ? "border-digital-green bg-[#ECFDF5]/60"
                              : "border-slate-200 bg-cloud"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 font-extrabold text-navy">
                              {n.kind === "message" ? (
                                <MessageSquare className="h-3.5 w-3.5 text-electric" />
                              ) : (
                                <Star className="h-3.5 w-3.5 text-amber-warn" />
                              )}
                              {n.serviceName}
                            </span>
                            {n.isUnread && (
                              <span className="rounded-full bg-[#EF4444] px-2 py-0.5 text-[10px] font-extrabold text-white">
                                Yeni
                              </span>
                            )}
                          </div>

                          <p className="mt-1 truncate text-[11px] font-medium text-slate-muted">
                            &ldquo;{n.customerText}&rdquo;
                          </p>

                          <div className="mt-2 rounded-xl border-l-2 border-digital-green bg-white px-2.5 py-2 font-semibold text-navy">
                            {n.serviceReply}
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <Link
                              href="/panel#servis-yanitlari"
                              onClick={() => setNotifOpen(false)}
                              className="text-[11px] font-extrabold text-electric hover:underline"
                            >
                              Detayı Gör →
                            </Link>
                            {n.isUnread && (
                              <button
                                type="button"
                                onClick={() => markNotifRead(n.kind, n.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-digital-green px-2.5 py-1 text-[11px] font-extrabold text-white"
                              >
                                <Check className="h-3 w-3" />
                                Okudum
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-4 py-6 pb-8 sm:px-6">
          {children}
        </main>

        <SiteFooter withBottomNavPadding />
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
              activeBase === item.href || activeBase.startsWith(`${item.href}/`);
            const isPending = pendingHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (pathname !== item.href) setPendingHref(item.href);
                }}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-bold transition ${
                  isActive ? "text-electric" : "text-slate-muted hover:text-navy"
                }`}
              >
                <Icon className={`h-5 w-5 ${isPending ? "animate-pulse" : ""}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
