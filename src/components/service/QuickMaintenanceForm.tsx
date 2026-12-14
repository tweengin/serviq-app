"use client";

import React, { useState } from "react";
import { AlertTriangle, Camera, CheckCircle2, Wrench } from "lucide-react";
import { compressAndUploadEvidence } from "@/lib/image-compress";

export interface CategoryOption {
  id: string;
  slug: string;
  name: string;
  defaultIntervalKm: number | null;
}

export interface WhatsappShareResult {
  approvalPath: string;
  approvalUrl: string;
  messageText: string;
  whatsappUrl: string;
}

interface QuickMaintenanceFormProps {
  sessionId: string;
  currentVehicleKm: number;
  categories: CategoryOption[];
  onCompleted: (result: {
    sessionId: string;
    kmWarning: boolean;
    whatsappShare: WhatsappShareResult | null;
  }) => void;
}

export function QuickMaintenanceForm({
  sessionId,
  currentVehicleKm,
  categories,
  onCompleted,
}: QuickMaintenanceFormProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    categories[0]?.id ?? ""
  );
  const [title, setTitle] = useState(categories[0]?.name ?? "Periyodik Bakım");
  const [partsSummary, setPartsSummary] = useState("");
  const [description, setDescription] = useState("");
  const [kmAtService, setKmAtService] = useState(String(currentVehicleKm));
  const [nextServiceKm, setNextServiceKm] = useState(
    categories[0]?.defaultIntervalKm
      ? String(currentVehicleKm + categories[0].defaultIntervalKm)
      : ""
  );

  const [odometerPhotoUrl, setOdometerPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [kmWarningPrompt, setKmWarningPrompt] = useState<{
    previousMaxKm: number;
    message: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function selectCategory(cat: CategoryOption) {
    setSelectedCategoryId(cat.id);
    setTitle(cat.name);
    const parsedKm = Number(kmAtService) || currentVehicleKm;
    if (cat.defaultIntervalKm) {
      setNextServiceKm(String(parsedKm + cat.defaultIntervalKm));
    }
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const url = await compressAndUploadEvidence(file, "odometer");
      setOdometerPhotoUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kadran fotoğrafı yüklenemedi.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function submitRecord(confirmKmWarning: boolean) {
    setError(null);
    if (!odometerPhotoUrl) {
      setError("Servis bakım kaydında km kadranı fotoğrafı zorunludur.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/maintenance/service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workOrderSessionId: sessionId,
          categoryId: selectedCategoryId || null,
          title,
          partsSummary: partsSummary.trim() || null,
          description: description.trim() || null,
          kmAtService: Number(kmAtService),
          odometerPhotoUrl,
          nextServiceKm: nextServiceKm ? Number(nextServiceKm) : null,
          confirmKmWarning,
        }),
      });

      const data = await res.json();

      if (res.status === 409 && data.code === "KM_LOWER_THAN_PREVIOUS") {
        setKmWarningPrompt({
          previousMaxKm: data.previousMaxKm,
          message: data.error,
        });
        return;
      }

      if (!res.ok) {
        setError(data.error ?? "Bakım kaydı tamamlanamadı.");
        return;
      }

      setKmWarningPrompt(null);
      onCompleted({
        sessionId,
        kmWarning: Boolean(data.kmWarning),
        whatsappShare: data.whatsappShare ?? null,
      });
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-electric/25 bg-cloud p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-electric" />
          <h3 className="text-sm font-extrabold text-navy">
            60 Saniyede Hızlı Bakım Girişi
          </h3>
        </div>
        <span className="text-[11px] font-bold text-slate-muted">
          Kaydedince oturum otomatik kapanır
        </span>
      </div>

      {/* Quick Category Chips */}
      <div className="flex flex-wrap gap-2">
        {categories.slice(0, 6).map((cat) => {
          const active = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => selectCategory(cat)}
              className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                active
                  ? "border-electric bg-electric text-white"
                  : "border-slate-200 bg-white text-navy hover:border-electric"
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {kmWarningPrompt && (
        <div className="space-y-3 rounded-2xl border-2 border-amber-warn bg-amber-warn/10 p-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-warn" />
            <p className="text-xs font-bold text-navy">
              {kmWarningPrompt.message}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => submitRecord(true)}
              className="min-h-12 rounded-xl bg-amber-warn px-4 text-xs font-extrabold text-white"
            >
              KM Uyarısı ile Kaydet ve Oturumu Kapat
            </button>
            <button
              type="button"
              onClick={() => setKmWarningPrompt(null)}
              className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-navy"
            >
              Kilometreyi Düzelt
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-navy">
            İşlem Başlığı
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-navy">
            Parça / Malzeme Özeti (Opsiyonel)
          </label>
          <input
            type="text"
            value={partsSummary}
            onChange={(e) => setPartsSummary(e.target.value)}
            placeholder="Örn. 5W-30 Castrol Yağ, Mann Yağ & Polen Filtresi"
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">
            Güncel KM (Kadran)
          </label>
          <input
            type="number"
            min={0}
            required
            value={kmAtService}
            onChange={(e) => {
              setKmAtService(e.target.value);
              setKmWarningPrompt(null);
            }}
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-bold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">
            Sonraki Bakım KM (Opsiyonel)
          </label>
          <input
            type="number"
            min={0}
            value={nextServiceKm}
            onChange={(e) => setNextServiceKm(e.target.value)}
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-navy">
            Teknisyen Notu (Opsiyonel)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Kısa teknik özet..."
            className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy focus:border-electric focus:outline-none"
          />
        </div>
      </div>

      {/* Mandatory Odometer Photo */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
        <div className="flex items-center gap-3">
          {odometerPhotoUrl ? (
            <img
              src={odometerPhotoUrl}
              alt="Kadran Önizleme"
              className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-electric/10 text-electric">
              <Camera className="h-5 w-5" />
            </div>
          )}
          <div>
            <p className="text-xs font-extrabold text-navy">
              KM Kadranı Fotoğrafı (Zorunlu)
            </p>
            <p className="text-[11px] font-medium text-slate-muted">
              {odometerPhotoUrl
                ? "WebP olarak sıkıştırılıp yüklendi."
                : "Tarayıcıda otomatik WebP sıkıştırması yapılır."}
            </p>
          </div>
        </div>

        <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-cloud px-4 text-xs font-bold text-navy transition hover:border-electric">
          <Camera className="h-4 w-4 text-electric" />
          <span>
            {uploading
              ? "Yükleniyor..."
              : odometerPhotoUrl
              ? "Değiştir"
              : "Fotoğraf Çek / Seç"}
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={uploading}
            onChange={handlePhotoChange}
            className="sr-only"
          />
        </label>
      </div>

      <button
        type="button"
        disabled={submitting || uploading || !odometerPhotoUrl || !title.trim()}
        onClick={() => submitRecord(false)}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-digital-green px-5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-50"
      >
        <CheckCircle2 className="h-5 w-5" />
        {submitting
          ? "Kaydediliyor..."
          : "Bakımı Kaydet & İş Emrini Kapat"}
      </button>
    </div>
  );
}
