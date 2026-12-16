"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

interface LogoutButtonProps {
  variant?: "light" | "dark";
  compactOnMobile?: boolean;
  className?: string;
}

export function LogoutButton({
  variant = "light",
  compactOnMobile = false,
  className = "",
}: LogoutButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/giris");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const baseStyle =
    variant === "dark"
      ? "border-white/15 bg-navy-light text-slate-200 hover:bg-white/10 hover:text-white"
      : "border-slate-200 bg-white text-navy hover:border-electric hover:text-electric";

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      aria-label={loading ? "Çıkılıyor..." : "Çıkış Yap"}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition disabled:opacity-60 ${
        compactOnMobile ? "min-w-12 px-3 sm:px-4" : "px-4"
      } ${baseStyle} ${className}`}
    >
      <LogOut className="h-4 w-4 shrink-0" />
      <span className={compactOnMobile ? "hidden sm:inline" : ""}>
        {loading ? "Çıkılıyor..." : "Çıkış Yap"}
      </span>
    </button>
  );
}
