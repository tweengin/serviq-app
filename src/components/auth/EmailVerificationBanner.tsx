"use client";

import { useState } from "react";
import { MailCheck, Send } from "lucide-react";

export function EmailVerificationBanner({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  async function handleResend() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/send-verification", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({
          type: "error",
          text: data.error ?? "Doğrulama e-postası gönderilemedi.",
        });
        return;
      }
      setMessage({
        type: "ok",
        text: data.message ?? "Doğrulama bağlantısı gönderildi.",
      });
    } catch {
      setMessage({ type: "error", text: "Sunucu bağlantı hatası." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-warn/45 bg-amber-warn/10 px-4 py-3 text-xs text-navy">
      <div className="flex min-w-0 items-start gap-2.5">
        <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-warn" />
        <div className="min-w-0">
          <p className="font-extrabold">E-posta adresinizi doğrulayın</p>
          <p className="break-words font-medium text-slate-700">
            <strong>{email}</strong> henüz doğrulanmadı. Yorum yazma ve sahiplik
            devri gibi işlemler için doğrulama bağlantısını onaylayın.
          </p>
          {message && (
            <p
              className={`mt-1 font-bold ${
                message.type === "ok" ? "text-digital-green" : "text-red-700"
              }`}
            >
              {message.text}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={handleResend}
        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-navy px-3.5 text-xs font-extrabold text-white transition hover:bg-navy-light disabled:opacity-60"
      >
        <Send className="h-3.5 w-3.5" />
        {busy ? "Gönderiliyor..." : "Doğrulama Maili Gönder"}
      </button>
    </div>
  );
}
