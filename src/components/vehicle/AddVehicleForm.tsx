"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CarFront, CheckCircle2, FileUp, Lock, Plus, X } from "lucide-react";
import {
  BODY_TYPE_LABELS,
  inferBodyType,
  resolveVehicleVisual,
  type StudioBodyType,
} from "@/lib/vehicle-catalog";
import {
  getModelsByBrand,
  OTHER_BRAND_VALUE,
  OTHER_MODEL_VALUE,
  TR_BRAND_NAMES,
} from "@/data/tr-vehicles";
import {
  FUEL_TYPE_OPTIONS,
  hasForbiddenVinChars,
  isValidIsoVin,
  isValidTrPlate,
  normalizeVinInput,
  sanitizePlateInput,
  type FuelTypeCode,
} from "@/lib/vehicle-validation";

export function AddVehicleForm({
  defaultOpen = false,
}: {
  defaultOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);

  const [vin, setVin] = useState("");
  const [plate, setPlate] = useState("");
  const [brandSelect, setBrandSelect] = useState("Volkswagen");
  const [customBrand, setCustomBrand] = useState("");
  const [modelSelect, setModelSelect] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [year, setYear] = useState("2023");
  const [currentKm, setCurrentKm] = useState("0");
  const [fuelType, setFuelType] = useState<FuelTypeCode>("BENZIN");
  const [bodyType, setBodyType] = useState<StudioBodyType>("HATCHBACK");
  const [shareHistoryWithPro, setShareHistoryWithPro] = useState(true);
  const [ruhsatConfirmed, setRuhsatConfirmed] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimedNotice, setClaimedNotice] = useState<string | null>(null);
  const [claimPrompt, setClaimPrompt] = useState<{
    reason: string;
    message: string;
    vehicleLabel: string;
  } | null>(null);
  const [claimNote, setClaimNote] = useState("");
  const [claimPhotoUrl, setClaimPhotoUrl] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submittingClaim, setSubmittingClaim] = useState(false);

  const isOtherBrand = brandSelect === OTHER_BRAND_VALUE;
  const availableModels = isOtherBrand ? [] : getModelsByBrand(brandSelect);
  const isOtherModel = isOtherBrand || modelSelect === OTHER_MODEL_VALUE;

  const resolvedBrand = isOtherBrand ? customBrand.trim() : brandSelect;
  const resolvedModel = isOtherModel ? customModel.trim() : modelSelect;
  const studioPreview = resolveVehicleVisual(
    resolvedBrand || "Araç",
    resolvedModel || "",
    bodyType
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setClaimedNotice(null);

    if (!isValidIsoVin(vin)) {
      setError(
        hasForbiddenVinChars(vin)
          ? "Şase numarasında I, O ve Q harfleri kullanılamaz."
          : "Şase numarası tam 17 haneli olmalıdır."
      );
      return;
    }
    if (!isValidTrPlate(plate)) {
      setError("Plaka Türkiye formatına uygun olmalıdır (örn. 34ABC123).");
      return;
    }
    if (resolvedBrand.length < 2 || resolvedModel.length < 1) {
      setError("Lütfen marka ve model seçiniz.");
      return;
    }
    if (!ruhsatConfirmed) {
      setError("Devam etmek için ruhsat eşleştirme onayını işaretleyin.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vin,
          plate,
          brand: resolvedBrand,
          model: resolvedModel,
          year: Number(year),
          currentKm: Number(currentKm),
          fuelType,
          bodyType,
          shareHistoryWithPro,
          ruhsatConfirmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.canRequestClaim) {
          const summary = data.vehicleSummary;
          setClaimPrompt({
            reason: String(data.claimReason ?? data.code ?? "OWNED_BY_OTHER"),
            message:
              data.error ??
              "Bu kayıt için ruhsat veya noter satış belgesiyle sahiplik talebi oluşturabilirsiniz.",
            vehicleLabel: summary
              ? `${summary.year ?? ""} ${summary.brand ?? ""} ${summary.model ?? ""}`.trim()
              : `${resolvedBrand} ${resolvedModel}`,
          });
          setError(null);
          return;
        }
        setClaimPrompt(null);
        setError(data.error ?? "Araç eklenemedi.");
        return;
      }

      setClaimPrompt(null);
      setClaimPhotoUrl(null);
      setClaimNote("");

      if (data.claimed) {
        const count = Number(data.importedRecordsCount ?? 0);
        setClaimedNotice(
          count > 0
            ? `Aracınız mevcut servis kaydıyla otomatik eşleştirildi! Önceden girilen ${count} adet bakım kaydı hesabınıza aktarıldı.`
            : "Aracınız mevcut sistem kaydıyla otomatik olarak hesabınıza bağlandı!"
        );
      }

      setVin("");
      setPlate("");
      setModelSelect("");
      setCustomBrand("");
      setCustomModel("");
      setRuhsatConfirmed(false);
      if (!data.claimed) {
        setOpen(false);
      }
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  }

  async function handleProofUpload(file: File | null) {
    if (!file) return;
    setUploadingProof(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("kind", "ownership");
      formData.append("file", file);
      const res = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Belge yüklenemedi.");
        return;
      }
      setClaimPhotoUrl(data.url);
    } catch {
      setError("Belge yükleme hatası.");
    } finally {
      setUploadingProof(false);
    }
  }

  async function handleSubmitOwnershipClaim() {
    if (!claimPhotoUrl) {
      setError("Lütfen ruhsat veya noter satış belgesi fotoğrafını yükleyin.");
      return;
    }
    setSubmittingClaim(true);
    setError(null);
    try {
      const res = await fetch("/api/ownership-claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vin,
          plate,
          proofPhotoUrl: claimPhotoUrl,
          note: claimNote.trim() || undefined,
          brand: resolvedBrand,
          model: resolvedModel,
          year: Number(year),
          bodyType,
          currentKm: Number(currentKm),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sahiplik talebi gönderilemedi.");
        return;
      }
      setClaimPrompt(null);
      setClaimPhotoUrl(null);
      setClaimNote("");
      setClaimedNotice(
        "Sahiplik doğrulama talebiniz oluşturuldu. İncelendiğinde veya mevcut sahip onayladığında araç otomatik hesabınıza aktarılacaktır."
      );
      setOpen(false);
      router.refresh();
    } catch {
      setError("Sunucu bağlantı hatası.");
    } finally {
      setSubmittingClaim(false);
    }
  }

  if (!open) {
    return (
      <div className="space-y-3">
        {claimedNotice && (
          <div className="flex items-center gap-2 rounded-2xl border border-digital-green/40 bg-digital-green/15 px-4 py-3 text-xs font-extrabold text-navy">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-digital-green" />
            <span>{claimedNotice}</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setClaimedNotice(null);
            setOpen(true);
          }}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white shadow-sm transition hover:bg-electric-dark"
        >
          <Plus className="h-5 w-5" />
          Yeni Araç Ekle
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 text-left shadow-sm sm:p-6"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CarFront className="h-5 w-5 text-electric" />
          <h2 className="text-base font-extrabold text-navy">
            Şifreli Araç Kaydı / Ruhsat Eşleştirme
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl text-slate-muted hover:bg-cloud hover:text-navy"
          aria-label="Kapat"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {claimedNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-digital-green/40 bg-digital-green/15 px-4 py-3 text-xs font-extrabold text-navy">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-digital-green" />
          <span>{claimedNotice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {claimPrompt && (
        <div className="space-y-3 rounded-2xl border-2 border-amber-warn/60 bg-amber-warn/10 p-4">
          <div>
            <p className="text-xs font-extrabold text-navy">
              Kayıt Çakışması: {claimPrompt.vehicleLabel}
            </p>
            <p className="mt-0.5 text-xs font-medium text-navy/85">
              {claimPrompt.message}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-extrabold text-navy hover:border-electric">
              <FileUp className="h-4 w-4 text-electric" />
              {uploadingProof
                ? "Belge yükleniyor..."
                : claimPhotoUrl
                  ? "Belge Yüklendi ✓ (Değiştir)"
                  : "Ruhsat / Noter Belgesi Seç"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleProofUpload(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <input
            type="text"
            maxLength={400}
            value={claimNote}
            onChange={(e) => setClaimNote(e.target.value)}
            placeholder="Kısa açıklama notu (örn. 2. el satın aldım, yeni plakam)..."
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-navy focus:border-electric focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submittingClaim || uploadingProof || !claimPhotoUrl}
              onClick={handleSubmitOwnershipClaim}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-electric px-4 text-xs font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-50"
            >
              {submittingClaim
                ? "Gönderiliyor..."
                : "Ruhsat / Noter Belgesi ile Sahiplik Talebi Gönder"}
            </button>
            <button
              type="button"
              onClick={() => {
                setClaimPrompt(null);
                setClaimPhotoUrl(null);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-muted"
            >
              Vazgeç
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-navy">
              Şase Numarası (17 Hane)
            </label>
            <span
              className={`text-[11px] font-bold ${
                hasForbiddenVinChars(vin)
                  ? "text-[#EF4444]"
                  : isValidIsoVin(vin)
                    ? "text-digital-green"
                    : "text-slate-muted"
              }`}
            >
              {hasForbiddenVinChars(vin)
                ? "I, O, Q yasak!"
                : isValidIsoVin(vin)
                  ? "Geçerli ✓"
                  : `${vin.length}/17`}
            </span>
          </div>
          <input
            type="text"
            required
            maxLength={17}
            value={vin}
            onChange={(e) => setVin(normalizeVinInput(e.target.value))}
            placeholder="WVWZZZ1KZAW123456"
            className={`mt-1.5 min-h-12 w-full rounded-xl border bg-white px-3.5 font-mono text-sm font-bold text-navy focus:outline-none ${
              hasForbiddenVinChars(vin)
                ? "border-[#EF4444] focus:border-[#EF4444]"
                : "border-slate-300 focus:border-electric"
            }`}
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-navy">Plaka</label>
            {plate.length > 0 && (
              <span
                className={`text-[11px] font-bold ${
                  isValidTrPlate(plate)
                    ? "text-digital-green"
                    : "text-[#EF4444]"
                }`}
              >
                {isValidTrPlate(plate) ? "Geçerli Plaka ✓" : "Örn. 34ABC123"}
              </span>
            )}
          </div>
          <input
            type="text"
            required
            maxLength={9}
            value={plate}
            onChange={(e) => setPlate(sanitizePlateInput(e.target.value))}
            placeholder="34ABC123"
            className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-navy focus:border-electric focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">Marka</label>
          <select
            value={brandSelect}
            onChange={(e) => {
              const nextBrand = e.target.value;
              setBrandSelect(nextBrand);
              setModelSelect("");
              setCustomModel("");
              if (nextBrand !== OTHER_BRAND_VALUE) {
                setCustomBrand("");
              }
            }}
            className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
          >
            {TR_BRAND_NAMES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
            <option value={OTHER_BRAND_VALUE}>Diğer Marka</option>
          </select>
          {isOtherBrand && (
            <input
              type="text"
              required
              value={customBrand}
              onChange={(e) => setCustomBrand(e.target.value)}
              placeholder="Marka adını yazın..."
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
            />
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-navy">Model</label>
          {!isOtherBrand ? (
            <select
              required
              value={modelSelect}
              onChange={(e) => {
                const nextModel = e.target.value;
                setModelSelect(nextModel);
                if (nextModel && nextModel !== OTHER_MODEL_VALUE) {
                  const matched = availableModels.find(
                    (m) => m.name === nextModel
                  );
                  if (matched) setBodyType(matched.bodyType);
                }
              }}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
            >
              <option value="">Model seçin...</option>
              {availableModels.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name} ({BODY_TYPE_LABELS[m.bodyType]})
                </option>
              ))}
              <option value={OTHER_MODEL_VALUE}>Diğer Model</option>
            </select>
          ) : null}

          {isOtherModel && (
            <input
              type="text"
              required
              value={customModel}
              onChange={(e) => {
                const next = e.target.value;
                setCustomModel(next);
                setBodyType(inferBodyType(resolvedBrand, next, bodyType));
              }}
              placeholder="Model adını yazın..."
              className={`${
                isOtherBrand ? "mt-1.5" : "mt-2"
              } min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none`}
            />
          )}
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-cloud px-3.5 py-2 sm:col-span-2">
          <img
            src={studioPreview.imageSrc}
            alt={studioPreview.bodyLabel}
            className="h-12 w-20 rounded-xl bg-white object-contain p-1"
          />
          <div className="text-xs">
            <p className="font-extrabold text-navy">
              {resolvedBrand || "Marka"} {resolvedModel || "Model"}
            </p>
            <p className="font-semibold text-slate-muted">
              Otomatik Kasa &amp; Görsel: {studioPreview.bodyLabel}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-bold text-navy">
              Kasa Tipi
            </label>
            <select
              value={bodyType}
              onChange={(e) => setBodyType(e.target.value as StudioBodyType)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-navy focus:border-electric focus:outline-none sm:text-sm"
            >
              {(Object.keys(BODY_TYPE_LABELS) as StudioBodyType[]).map((bt) => (
                <option key={bt} value={bt}>
                  {BODY_TYPE_LABELS[bt]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-navy">Yakıt</label>
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value as FuelTypeCode)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-navy focus:border-electric focus:outline-none sm:text-sm"
            >
              {FUEL_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-bold text-navy">Yıl</label>
            <input
              type="number"
              min={1980}
              max={2028}
              required
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-navy">
              Güncel KM
            </label>
            <input
              type="number"
              min={0}
              required
              value={currentKm}
              onChange={(e) => setCurrentKm(e.target.value)}
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-2.5">
          <input
            type="checkbox"
            checked={shareHistoryWithPro}
            onChange={(e) => setShareHistoryWithPro(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-electric"
          />
          <span className="text-xs font-semibold text-navy">
            Araç servisteyken üye PRO servislerin geçmiş bakım özetini
            görmesine izin ver.
          </span>
        </label>

        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-2.5">
          <input
            type="checkbox"
            checked={ruhsatConfirmed}
            onChange={(e) => setRuhsatConfirmed(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-digital-green"
          />
          <span className="text-xs font-semibold text-navy">
            Aracın ruhsat sahibi/yetkilisi olduğumu, girdiğim şase ve plaka
            bilgilerinin ruhsatla eşleştiğini doğruluyorum.{" "}
            <strong className="text-[#EF4444]">(Zorunlu)</strong>
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-muted">
          <Lock className="h-4 w-4 text-digital-green" />
          Şase ve plaka AES-256-GCM + HMAC-SHA256 ile korunur. Servis geçmişi
          varsa otomatik eşleşir.
        </span>

        <button
          type="submit"
          disabled={
            loading ||
            !ruhsatConfirmed ||
            !isValidIsoVin(vin) ||
            !isValidTrPlate(plate) ||
            !resolvedBrand ||
            !resolvedModel
          }
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-electric px-6 text-sm font-bold text-white transition hover:bg-electric-dark disabled:opacity-50"
        >
          {loading ? "Şifreleniyor..." : "Aracı Kaydet / Eşleştir"}
        </button>
      </div>
    </form>
  );
}
