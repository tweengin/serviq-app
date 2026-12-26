"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CarFront,
  CheckCircle2,
  Megaphone,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { MaintenanceCategoryBadges } from "@/components/vehicle/MaintenanceCategoryBadges";
import type { MaintenanceCategoryGroup } from "@/lib/maintenance-categories";

interface ApprovalDetails {
  mode: "MAINTENANCE" | "CONSENT_INVITE";
  serviceName: string;
  serviceLocation: string;
  vehicleBrand: string;
  vehicleModel: string;
  vehicleYear: number;
  title: string;
  description: string | null;
  partsSummary: string | null;
  categoryGroups: MaintenanceCategoryGroup[];
  kmAtService: number;
  kmWarning: boolean;
  odometerPhotoUrl: string | null;
  performedAt: string;
  nextServiceKm: number | null;
  nextServiceDate: string | null;
  isUnclaimed: boolean;
  isLoggedIn: boolean;
  canManageConsents: boolean;
  shareHistoryConsent: boolean;
  recallContactConsent: boolean;
  marketingOptInConsent: boolean;
}

export function CustomerApprovalClient({
  token,
  initial,
}: {
  token: string;
  initial: ApprovalDetails;
}) {
  const router = useRouter();
  const [isUnclaimed, setIsUnclaimed] = useState(initial.isUnclaimed);
  const [shareHistory, setShareHistory] = useState(initial.shareHistoryConsent);
  const [recallContact, setRecallContact] = useState(initial.recallContactConsent);
  const [marketingOptIn, setMarketingOptIn] = useState(
    initial.marketingOptInConsent
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveConsents(
    nextHistory: boolean,
    nextRecall: boolean,
    nextMarketing: boolean
  ) {
    setSaving(true);
    setError(null);
    setSavedNotice(null);

    try {
      const res = await fetch(`/api/approvals/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shareHistory: nextHistory,
          recallContact: nextRecall,
          marketingOptIn: nextMarketing,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Tercihler kaydedilemedi.");
        return;
      }
      if (data.claimed) {
        setIsUnclaimed(false);
      }
      setShareHistory(nextHistory);
      setRecallContact(nextRecall);
      setMarketingOptIn(nextMarketing);
      setSavedNotice(
        data.claimed
          ? "Aracınız hesabınıza bağlandı ve tüm bakım kayıtları aktarıldı!"
          : "Gizlilik ve iletişim tercihleriniz güncellendi."
      );
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Service Header Card */}
      {isUnclaimed && (
        <section className="rounded-3xl border-2 border-electric bg-gradient-to-r from-[#EFF6FF] via-white to-[#ECFDF5] p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-electric text-white">
                <CarFront className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-navy">
                  Bu Araç Henüz Hesabınıza Bağlı Değil
                </p>
                <p className="mt-0.5 text-xs font-medium text-slate-700">
                  {initial.isLoggedIn
                    ? "Tek tıkla aracı hesabınıza bağlayıp yapılan tüm bakım kayıtlarını görüntüleyebilirsiniz."
                    : "Ücretsiz SERVIQ üyeliğinizi tamamladığınız anda bu araç ve yapılan bakım kayıtları otomatik olarak panelinize bağlanır."}
                </p>
                <p className="mt-1.5 text-[11px] font-bold text-amber-warn">
                  Aracın ruhsat sahibi siz değilseniz bu bağlantıyı araç sahibine
                  iletin; onaylayan hesap aracın sahibi olarak tanımlanır.
                </p>
              </div>
            </div>

            {initial.isLoggedIn ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => saveConsents(true, true, marketingOptIn)}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-digital-green px-5 text-xs font-extrabold text-white shadow-sm transition hover:brightness-95"
              >
                <CheckCircle2 className="h-4 w-4" />
                Bu Aracı Hesabıma Bağla &amp; İzinleri Kaydet
              </button>
            ) : (
              <Link
                href={`/giris?intent=owner&claimToken=${encodeURIComponent(token)}`}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-xs font-extrabold text-white shadow-sm transition hover:bg-electric-dark"
              >
                Ücretsiz Üye Ol / Giriş Yap ve Sahiplen
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-electric">
              {initial.serviceName}
            </p>
            <h1 className="mt-1 text-xl font-extrabold text-navy sm:text-2xl">
              {initial.title}
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-slate-muted">
              {initial.serviceLocation} •{" "}
              {new Date(initial.performedAt).toLocaleDateString("tr-TR")}
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-digital-green/15 px-3 py-1.5 text-xs font-extrabold text-navy">
            <CheckCircle2 className="h-4 w-4 text-digital-green" />
            {initial.mode === "CONSENT_INVITE"
              ? "Anlık Oturum Onayı"
              : "Servis Doğrulandı"}
          </span>
        </div>

        {initial.mode === "CONSENT_INVITE" && initial.description && (
          <p className="mt-3 rounded-2xl border border-electric/20 bg-electric/5 px-4 py-3 text-xs font-semibold text-navy">
            {initial.description}
          </p>
        )}

        {initial.kmWarning && (
          <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-amber-warn/40 bg-amber-warn/10 px-4 py-3 text-xs font-bold text-navy">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-warn" />
            <span>
              KM Uyarısı: Girilen kilometre önceki kayıtlardan düşük olduğu için
              servis tarafından uyarı bayrağı ile işaretlendi.
            </span>
          </div>
        )}

        <div className="mt-5 grid gap-3 rounded-2xl border border-slate-100 bg-cloud p-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-muted">
              Araç Modeli (Şase/Plaka Gizli)
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-navy">
              {initial.vehicleYear} {initial.vehicleBrand} {initial.vehicleModel}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-muted">
              İşlem Kilometresi
            </p>
            <p className="mt-0.5 text-sm font-extrabold text-navy">
              {initial.kmAtService.toLocaleString("tr-TR")} km
              {initial.nextServiceKm
                ? ` • Sonraki: ${initial.nextServiceKm.toLocaleString("tr-TR")} km`
                : ""}
              {initial.nextServiceDate
                ? ` • Tarih: ${new Date(initial.nextServiceDate).toLocaleDateString("tr-TR")}`
                : ""}
            </p>
          </div>
          {initial.categoryGroups.length > 0 && (
            <div className="sm:col-span-2">
              <p className="text-[11px] font-bold uppercase text-slate-muted">
                Kategori Bazlı Yapılan İşlemler
              </p>
              <MaintenanceCategoryBadges groups={initial.categoryGroups} />
            </div>
          )}
          {initial.partsSummary && (
            <div className="sm:col-span-2">
              <p className="text-[11px] font-bold uppercase text-slate-muted">
                Kullanılan Parçalar / Özet
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-navy">
                <Wrench className="h-4 w-4 shrink-0 text-electric" />
                {initial.partsSummary}
              </p>
            </div>
          )}
        </div>

        {/* Odometer Photo Proof (Auth-gated to verified owner/admin, maintenance mode only) */}
        {initial.mode === "MAINTENANCE" && (
          <div className="mt-4">
            <p className="text-xs font-bold text-slate-muted">
              KM Kadranı Fotoğraf Kanıtı
            </p>
            {initial.canManageConsents && initial.odometerPhotoUrl ? (
              <div className="mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-cloud">
                <img
                  src={initial.odometerPhotoUrl}
                  alt="KM Kadranı Kanıtı"
                  className="max-h-60 w-full object-contain"
                />
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-3 text-xs text-slate-muted">
                <span className="font-semibold">
                  Kadran fotoğrafı KVKK güvenliği gereği yalnızca araç sahibi
                  giriş yaptığında görüntülenir.
                </span>
                {!initial.isLoggedIn && (
                  <Link
                    href={`/giris?claimToken=${encodeURIComponent(token)}`}
                    className="font-extrabold text-electric underline"
                  >
                    Giriş Yap →
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* One-Click Consent Controls */}
      <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-extrabold text-navy">
          Tek Tıkla Paylaşım ve Bakım Hatırlatma İzinleri
        </h2>

        {!isUnclaimed && !initial.canManageConsents && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-warn/40 bg-amber-warn/10 px-4 py-3 text-xs text-navy">
            <span className="font-bold">
              İzin tercihlerini değiştirmek için bu aracın sahibi olarak giriş
              yapmalısınız.
            </span>
            <Link
              href="/giris"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-navy px-4 text-xs font-extrabold text-white"
            >
              Araç Sahibi Girişi
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {savedNotice && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-digital-green/30 bg-digital-green/10 px-4 py-2.5 text-xs font-bold text-navy">
            <span>{savedNotice}</span>
            {!isUnclaimed && initial.isLoggedIn && (
              <Link href="/panel" className="font-extrabold text-electric underline">
                Panelime Git →
              </Link>
            )}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={saving || (!isUnclaimed && !initial.canManageConsents)}
          onClick={() =>
            saveConsents(!shareHistory, recallContact, marketingOptIn)
          }
          className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
            shareHistory
              ? "border-digital-green bg-digital-green/10"
              : "border-slate-200 bg-cloud"
          }`}
        >
          <div className="flex items-center gap-3">
            <ShieldCheck
              className={`h-5 w-5 shrink-0 ${
                shareHistory ? "text-digital-green" : "text-slate-muted"
              }`}
            />
            <div>
              <p className="text-sm font-extrabold text-navy">
                Ortak Havuz Geçmiş Paylaşım İzni
              </p>
              <p className="text-xs font-medium text-slate-muted">
                Üye PRO servisler araç servisteyken bakım geçmişini görsün.
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
              shareHistory
                ? "bg-digital-green text-white"
                : "bg-slate-200 text-navy"
            }`}
          >
            {shareHistory ? "Açık" : "Kapalı"}
          </span>
        </button>

        <button
          type="button"
          disabled={saving || (!isUnclaimed && !initial.canManageConsents)}
          onClick={() =>
            saveConsents(shareHistory, !recallContact, marketingOptIn)
          }
          className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
            recallContact
              ? "border-electric bg-electric/10"
              : "border-slate-200 bg-cloud"
          }`}
        >
          <div className="flex items-center gap-3">
            <BellRing
              className={`h-5 w-5 shrink-0 ${
                recallContact ? "text-electric" : "text-slate-muted"
              }`}
            />
            <div>
              <p className="text-sm font-extrabold text-navy">
                Hizmet ve Geri Çağırma Bildirimleri
              </p>
              <p className="text-xs font-medium text-slate-muted">
                {initial.serviceName} bakım bitti, hatırlatma ve eksik işlem
                bildirimleri gönderebilsin.
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
              recallContact
                ? "bg-electric text-white"
                : "bg-slate-200 text-navy"
            }`}
          >
            {recallContact ? "Açık" : "Kapalı"}
          </span>
        </button>

        <button
          type="button"
          disabled={saving || (!isUnclaimed && !initial.canManageConsents)}
          onClick={() =>
            saveConsents(shareHistory, recallContact, !marketingOptIn)
          }
          className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
            marketingOptIn
              ? "border-amber-warn bg-amber-warn/10"
              : "border-slate-200 bg-cloud"
          }`}
        >
          <div className="flex items-center gap-3">
            <Megaphone
              className={`h-5 w-5 shrink-0 ${
                marketingOptIn ? "text-amber-warn" : "text-slate-muted"
              }`}
            />
            <div>
              <p className="text-sm font-extrabold text-navy">
                Kampanya ve Ticari İleti İzni (İYS)
              </p>
              <p className="text-xs font-medium text-slate-muted">
                İndirim kuponu, fırsat ve tanıtım iletileri (varsayılan kapalı).
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ${
              marketingOptIn
                ? "bg-amber-warn text-white"
                : "bg-slate-200 text-navy"
            }`}
          >
            {marketingOptIn ? "Açık" : "Kapalı"}
          </span>
        </button>
      </section>
    </div>
  );
}
