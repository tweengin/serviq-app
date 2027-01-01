"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Plus,
  X,
} from "lucide-react";
import {
  compressAndUploadEvidenceDetailed,
  type ClientOdometerVerification,
} from "@/lib/image-compress";

export interface OwnerCategoryOption {
  id: string;
  slug: string;
  name: string;
  defaultIntervalKm: number | null;
}

interface OwnerDeclarationFormProps {
  vehicleId: string;
  vehicleLabel: string;
  currentKm: number;
  categories: OwnerCategoryOption[];
  initialExternalPlaceId?: string | null;
  initialServiceCenterId?: string | null;
  initialServiceCenterName?: string | null;
}

export function OwnerDeclarationForm({
  vehicleId,
  vehicleLabel,
  currentKm,
  categories,
  initialExternalPlaceId = null,
  initialServiceCenterId = null,
  initialServiceCenterName = null,
}: OwnerDeclarationFormProps) {
  const router = useRouter();
  const [open, setOpen] = useState(
    Boolean(initialExternalPlaceId || initialServiceCenterId)
  );
  const [externalPlaceId, setExternalPlaceId] = useState<string | null>(
    initialExternalPlaceId
  );
  const [serviceCenterId, setServiceCenterId] = useState<string | null>(
    initialServiceCenterId
  );
  const [serviceCenterName, setServiceCenterName] = useState<string | null>(
    initialServiceCenterName
  );

  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [title, setTitle] = useState(categories[0]?.name ?? "Periyodik Bakım");
  const [partsSummary, setPartsSummary] = useState("");
  const [kmAtService, setKmAtService] = useState(String(currentKm));
  const [odometerPhotoUrl, setOdometerPhotoUrl] = useState("");
  const [odometerVerification, setOdometerVerification] =
    useState<ClientOdometerVerification | null>(null);
  const [invoicePhotoUrl, setInvoicePhotoUrl] = useState("");

  const [uploadingKind, setUploadingKind] = useState<
    "odometer" | "invoice" | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [kmWarningPrompt, setKmWarningPrompt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const parsedKm = Number(kmAtService);
  const isLowerThanCurrent =
    kmAtService.trim() !== "" &&
    Number.isFinite(parsedKm) &&
    currentKm > 0 &&
    parsedKm < currentKm;

  async function handleUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "odometer" | "invoice"
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingKind(kind);
    if (kind === "odometer") setOdometerVerification(null);
    try {
      const result = await compressAndUploadEvidenceDetailed(file, kind, {
        expectedKm:
          kind === "odometer" && Number.isFinite(parsedKm) && parsedKm > 0
            ? parsedKm
            : undefined,
      });
      if (kind === "odometer") {
        setOdometerPhotoUrl(result.url);
        setOdometerVerification(result.verification);
      } else {
        setInvoicePhotoUrl(result.url);
      }
    } catch (err) {
      if (kind === "odometer") {
        setOdometerPhotoUrl("");
        setOdometerVerification(null);
      }
      setError(err instanceof Error ? err.message : "Fotoğraf yüklenemedi.");
    } finally {
      setUploadingKind(null);
      e.target.value = "";
    }
  }

  async function submitDeclaration(confirmKmWarning: boolean) {
    setError(null);
    if (!odometerPhotoUrl || !invoicePhotoUrl) {
      setError(
        "Araç sahibi beyanında hem KM kadranı hem fatura/işlem fotoğrafı zorunludur."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/maintenance/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId,
          categoryId: categoryId || null,
          serviceCenterId: serviceCenterId || null,
          externalPlaceId: externalPlaceId || null,
          title,
          partsSummary: partsSummary.trim() || null,
          kmAtService: Number(kmAtService),
          odometerPhotoUrl,
          invoicePhotoUrl,
          confirmKmWarning,
        }),
      });
      const data = await res.json();

      if (res.status === 409 && data.code === "KM_LOWER_THAN_PREVIOUS") {
        setKmWarningPrompt(data.error);
        return;
      }

      if (!res.ok) {
        setError(data.error ?? "Beyan kaydedilemedi.");
        return;
      }

      setKmWarningPrompt(null);
      setOdometerPhotoUrl("");
      setInvoicePhotoUrl("");
      setPartsSummary("");
      setOpen(false);
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-navy transition hover:border-electric hover:text-electric"
      >
        <Plus className="h-4 w-4 text-electric" />
        Sahip Beyanı Ekle (Kadran + Fatura)
      </button>
    );
  }

  return (
    <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-extrabold text-navy">
            Araç Sahibi Beyanı — {vehicleLabel}
          </h4>
          <p className="text-xs font-medium text-slate-muted">
            KM kadranı + fatura/fiş fotoğrafı zorunludur.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl text-slate-muted hover:bg-cloud"
          aria-label="Kapat"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {serviceCenterId && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-electric/35 bg-electric/10 px-3.5 py-2 text-xs font-bold text-navy">
          <span>
            Seçili SERVIQ Servisi:{" "}
            <strong>{serviceCenterName || "Üye Servis"}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              setServiceCenterId(null);
              setServiceCenterName(null);
            }}
            className="shrink-0 text-[11px] font-extrabold text-slate-muted hover:text-navy"
          >
            Kaldır
          </button>
        </div>
      )}

      {externalPlaceId && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-digital-green/35 bg-digital-green/10 px-3.5 py-2 text-xs font-bold text-navy">
          <span>
            Google Maps Servis Referansı (placeId) bağlı — yalnızca sizin
            girdiğiniz araç/işlem bilgisi kaydedilir.
          </span>
          <button
            type="button"
            onClick={() => setExternalPlaceId(null)}
            className="shrink-0 text-[11px] font-extrabold text-slate-muted hover:text-navy"
          >
            Kaldır
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {kmWarningPrompt && (
        <div className="space-y-3 rounded-2xl border-2 border-amber-warn bg-amber-warn/10 p-4">
          <p className="flex items-center gap-2 text-xs font-bold text-navy">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-warn" />
            {kmWarningPrompt}
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={() => submitDeclaration(true)}
            className="min-h-12 rounded-xl bg-amber-warn px-4 text-xs font-extrabold text-white"
          >
            KM Uyarısı ile Beyanı Kaydet
          </button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold text-navy">Kategori</label>
          <select
            value={categoryId}
            onChange={(e) => {
              const id = e.target.value;
              setCategoryId(id);
              const found = categories.find((c) => c.id === id);
              if (found) setTitle(found.name);
            }}
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">KM</label>
          <input
            type="number"
            min={0}
            value={kmAtService}
            onChange={(e) => {
              setKmAtService(e.target.value);
              setKmWarningPrompt(null);
            }}
            className={`mt-1 min-h-12 w-full rounded-xl border bg-white px-3.5 text-sm font-bold text-navy ${
              isLowerThanCurrent ? "border-amber-warn" : "border-slate-300"
            }`}
          />
          {isLowerThanCurrent && (
            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] font-bold text-amber-warn">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Girilen KM ({parsedKm.toLocaleString("tr-TR")} km), kayıtlı
                güncel KM&apos;den ({currentKm.toLocaleString("tr-TR")} km) düşük.
              </span>
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-navy">
            İşlem Başlığı
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-navy">
            Parça / Not (Opsiyonel)
          </label>
          <input
            type="text"
            value={partsSummary}
            onChange={(e) => setPartsSummary(e.target.value)}
            placeholder="Örn. Bosch silecek, akü vb."
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy"
          />
        </div>
      </div>

      {/* Two Mandatory Evidence Uploads */}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-cloud px-4 py-2.5">
          <span className="flex items-center gap-2 text-xs font-bold text-navy">
            <Camera className="h-4 w-4 text-electric" />
            {uploadingKind === "odometer"
              ? "Kadran doğrulanıyor..."
              : odometerPhotoUrl
              ? "Kadran Yüklendi ✓"
              : "1. KM Kadranı (Zorunlu)"}
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={uploadingKind !== null}
            onChange={(e) => handleUpload(e, "odometer")}
            className="sr-only"
          />
        </label>

        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-cloud px-4 py-2.5">
          <span className="flex items-center gap-2 text-xs font-bold text-navy">
            <FileText className="h-4 w-4 text-electric" />
            {uploadingKind === "invoice"
              ? "Yükleniyor..."
              : invoicePhotoUrl
              ? "Fatura Yüklendi ✓"
              : "2. Fatura / Fiş (Zorunlu)"}
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={uploadingKind !== null}
            onChange={(e) => handleUpload(e, "invoice")}
            className="sr-only"
          />
        </label>
      </div>

      {odometerVerification?.status === "VERIFIED" && (
        <div className="flex items-center gap-1.5 rounded-xl bg-digital-green/15 px-3 py-2 text-[11px] font-extrabold text-navy">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-digital-green" />
          <span>
            Kadran doğrulandı ✓
            {odometerVerification.detectedKm !== null
              ? ` (${odometerVerification.detectedKm.toLocaleString("tr-TR")} km)`
              : ""}
          </span>
        </div>
      )}

      {odometerVerification?.status === "KM_MISMATCH" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-warn/50 bg-amber-warn/10 px-3 py-2 text-[11px] font-bold text-navy">
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-warn" />
            {odometerVerification.reasonTr}
          </span>
          {odometerVerification.detectedKm !== null && (
            <button
              type="button"
              onClick={() => {
                setKmAtService(String(odometerVerification.detectedKm));
                setOdometerVerification({
                  ...odometerVerification,
                  status: "VERIFIED",
                });
              }}
              className="rounded-lg bg-amber-warn px-2.5 py-1 text-[11px] font-extrabold text-white"
            >
              Okunan KM&apos;yi Uygula
            </button>
          )}
        </div>
      )}

      {odometerVerification?.status === "UNAVAILABLE" && (
        <p className="rounded-xl bg-slate-100 px-3 py-2 text-[11px] font-medium text-slate-muted">
          Fotoğraf kaydedildi (otomatik kadran analizi şu an yanıt vermedi).
        </p>
      )}

      <button
        type="button"
        disabled={
          submitting ||
          uploadingKind !== null ||
          !odometerPhotoUrl ||
          !invoicePhotoUrl
        }
        onClick={() => submitDeclaration(false)}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white disabled:opacity-50"
      >
        <CheckCircle2 className="h-4 w-4" />
        {submitting ? "Kaydediliyor..." : "Beyan Kaydını Ekle"}
      </button>
    </div>
  );
}
