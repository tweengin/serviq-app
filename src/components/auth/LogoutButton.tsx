"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

interface LogoutButtonProps {
  variant?: "light" | "dark";
  className?: string;
}

export function LogoutButton({
  variant = "light",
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
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition disabled:opacity-60 ${baseStyle} ${className}`}
    >
      <LogOut className="h-4 w-4" />
      <span>{loading ? "Çıkılıyor..." : "Çıkış Yap"}</span>
    </button>
  );
}
