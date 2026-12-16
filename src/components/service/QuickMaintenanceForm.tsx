"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Wrench,
} from "lucide-react";
import { compressAndUploadEvidence } from "@/lib/image-compress";
import {
  formatTrMobileInput,
  isValidTrMobilePhone,
} from "@/lib/format-validation";
import { Stepper, type StepperStep } from "@/components/bits/Stepper";

export interface SubCategoryOption {
  id: string;
  slug: string;
  name: string;
  defaultIntervalKm: number | null;
  allowFreeText: boolean;
}

export interface CategoryOption {
  id: string;
  slug: string;
  name: string;
  defaultIntervalKm: number | null;
  allowFreeText: boolean;
  children: SubCategoryOption[];
}

export interface WhatsappShareResult {
  approvalPath: string;
  approvalUrl: string;
  messageText: string;
  whatsappUrl: string;
  initialCustomerPhone?: string | null;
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

const MAINTENANCE_STEPS: StepperStep[] = [
  { id: "operation", title: "İşlem Seçimi", shortLabel: "İşlem" },
  { id: "odometer", title: "KM & Kadran", shortLabel: "KM & Foto" },
  { id: "confirm", title: "Onay & Kaydet", shortLabel: "Kaydet" },
];

function buildDerivedTitle(
  parentName: string,
  selectedNames: string[]
): string {
  if (selectedNames.length === 0) return parentName;
  return `${parentName} — ${selectedNames.join(", ")}`;
}

export function QuickMaintenanceForm({
  sessionId,
  currentVehicleKm,
  categories,
  onCompleted,
}: QuickMaintenanceFormProps) {
  const firstParent = categories[0] ?? null;

  const [step, setStep] = useState(0);
  const [selectedParentId, setSelectedParentId] = useState<string>(
    firstParent?.id ?? ""
  );
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [title, setTitle] = useState(firstParent?.name ?? "Periyodik Bakım");
  const [partsSummary, setPartsSummary] = useState("");
  const [faultResolution, setFaultResolution] = useState("");
  const [description, setDescription] = useState("");
  const [kmAtService, setKmAtService] = useState(String(currentVehicleKm));
  const [nextServiceKm, setNextServiceKm] = useState(
    firstParent?.defaultIntervalKm
      ? String(currentVehicleKm + firstParent.defaultIntervalKm)
      : ""
  );
  const [nextServiceDate, setNextServiceDate] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [odometerPhotoUrl, setOdometerPhotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [kmWarningPrompt, setKmWarningPrompt] = useState<{
    previousMaxKm: number;
    message: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedParent =
    categories.find((c) => c.id === selectedParentId) ?? firstParent;
  const subOptions = selectedParent?.children ?? [];
  const selectedSubOptions = subOptions.filter((s) =>
    selectedSubIds.includes(s.id)
  );
  const requiresFaultResolution = Boolean(selectedParent?.allowFreeText);

  function selectParentCategory(cat: CategoryOption) {
    setSelectedParentId(cat.id);
    setSelectedSubIds([]);
    setTitle(cat.name);
    setError(null);
    const parsedKm = Number(kmAtService) || currentVehicleKm;
    if (cat.defaultIntervalKm) {
      setNextServiceKm(String(parsedKm + cat.defaultIntervalKm));
    } else {
      setNextServiceKm("");
    }
  }

  function toggleSubOption(sub: SubCategoryOption) {
    if (!selectedParent) return;
    const exists = selectedSubIds.includes(sub.id);
    const nextIds = exists
      ? selectedSubIds.filter((id) => id !== sub.id)
      : [...selectedSubIds, sub.id];

    setSelectedSubIds(nextIds);
    const nextNames = selectedParent.children
      .filter((c) => nextIds.includes(c.id))
      .map((c) => c.name);
    setTitle(buildDerivedTitle(selectedParent.name, nextNames));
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
      setError(
        err instanceof Error ? err.message : "Kadran fotoğrafı yüklenemedi."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const isStep0Valid =
    Boolean(title.trim()) &&
    (!requiresFaultResolution || faultResolution.trim().length >= 5);
  const isStep1Valid =
    Boolean(odometerPhotoUrl) && !uploading && kmAtService.trim() !== "";

  function goToStep(next: number) {
    setError(null);
    if (next > 0 && !isStep0Valid) {
      setError(
        requiresFaultResolution
          ? "Arıza seçildiğinde en az 5 karakterlik Arıza Tespiti ve Çözüm yazılmalıdır."
          : "İşlem başlığı zorunludur."
      );
      setStep(0);
      return;
    }
    if (next > 1 && !isStep1Valid) {
      setError("Servis bakım kaydında km kadranı fotoğrafı zorunludur.");
      setStep(1);
      return;
    }
    setStep(next);
  }

  async function submitRecord(confirmKmWarning: boolean) {
    setError(null);
    if (requiresFaultResolution && faultResolution.trim().length < 5) {
      setStep(0);
      setError("Arıza Tespiti ve Yapılan Çözüm alanı zorunludur.");
      return;
    }
    if (!odometerPhotoUrl) {
      setStep(1);
      setError("Servis bakım kaydında km kadranı fotoğrafı zorunludur.");
      return;
    }
    if (customerPhone.trim() && !isValidTrMobilePhone(customerPhone)) {
      setError(
        "Müşteri WhatsApp numarası 05 ile başlayan tam 11 hane olmalıdır (örn. 0532 123 45 67)."
      );
      return;
    }

    const selectedSubNames = selectedSubOptions.map((s) => s.name);
    const combinedPartsSummary = [
      ...selectedSubNames,
      partsSummary.trim(),
    ]
      .filter(Boolean)
      .join(" • ")
      .slice(0, 500);

    const combinedDescription = [
      requiresFaultResolution && faultResolution.trim()
        ? `Arıza Tespit & Çözüm: ${faultResolution.trim()}`
        : "",
      description.trim(),
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1000);

    const primaryCategoryId =
      selectedSubOptions[0]?.id ?? selectedParent?.id ?? null;

    setSubmitting(true);
    try {
      const res = await fetch("/api/maintenance/service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workOrderSessionId: sessionId,
          categoryId: primaryCategoryId,
          title: title.trim().slice(0, 300),
          partsSummary: combinedPartsSummary || null,
          description: combinedDescription || null,
          kmAtService: Number(kmAtService),
          odometerPhotoUrl,
          nextServiceKm: nextServiceKm ? Number(nextServiceKm) : null,
          nextServiceDate: nextServiceDate || null,
          customerPhone: customerPhone.trim() || null,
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

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      <Stepper
        steps={MAINTENANCE_STEPS}
        currentStep={step}
        onStepChange={goToStep}
        canAdvance={(step === 0 && isStep0Valid) || (step === 1 && isStep1Valid)}
      >
        {step === 0 && (
          <div className="space-y-4">
            {/* Level 1: 4 Main Category Tabs */}
            <div>
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-muted">
                1. Ana İşlem Kategorisi
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {categories.map((cat) => {
                  const active = selectedParent?.id === cat.id;
                  const isFault = cat.allowFreeText;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => selectParentCategory(cat)}
                      className={`min-h-12 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                        active
                          ? isFault
                            ? "border-amber-warn bg-amber-warn text-white shadow-xs"
                            : "border-navy bg-navy text-white shadow-xs"
                          : "border-slate-200 bg-white text-navy hover:border-electric"
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Level 2: Multi-Select Sub-Options for the Active Main Category */}
            {subOptions.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-muted">
                    2. Hızlı Seçenekler (Çoklu Seçilebilir)
                  </p>
                  {selectedSubIds.length > 0 && (
                    <span className="rounded-full bg-electric/10 px-2.5 py-0.5 text-[11px] font-extrabold text-electric">
                      {selectedSubIds.length} seçildi
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {subOptions.map((sub) => {
                    const checked = selectedSubIds.includes(sub.id);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => toggleSubOption(sub)}
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          checked
                            ? "border-electric bg-electric text-white shadow-xs"
                            : "border-slate-200 bg-cloud text-navy hover:border-electric"
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                        <span>{sub.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Arıza Required Diagnostic & Resolution Field */}
            {requiresFaultResolution && (
              <div className="rounded-2xl border-2 border-amber-warn/70 bg-amber-warn/10 p-3.5">
                <label className="flex items-center gap-1.5 text-xs font-extrabold text-navy">
                  <AlertTriangle className="h-4 w-4 text-amber-warn" />
                  Arıza Tespiti ve Yapılan Çözüm (Zorunlu)
                </label>
                <textarea
                  rows={3}
                  value={faultResolution}
                  onChange={(e) => setFaultResolution(e.target.value)}
                  placeholder="Tespit edilen arıza kodu/sebebi ve yapılan onarımı yazın (en az 5 karakter)..."
                  className="mt-2 w-full rounded-xl border border-amber-warn/50 bg-white px-3.5 py-2.5 text-sm font-medium text-navy focus:border-electric focus:outline-none"
                />
              </div>
            )}

            <div className="grid gap-3">
              <div>
                <label className="block text-xs font-bold text-navy">
                  İşlem Başlığı
                </label>
                <textarea
                  rows={2}
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy">
                  Parça / Malzeme / Ek Detay (Opsiyonel)
                </label>
                <input
                  type="text"
                  value={partsSummary}
                  onChange={(e) => setPartsSummary(e.target.value)}
                  placeholder="Örn. 5W-30 Castrol Yağ, Mann Filtre Seti..."
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy focus:border-electric focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!isStep0Valid}
              onClick={() => goToStep(1)}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-50"
            >
              Devam Et: KM &amp; Kadran Fotoğrafı
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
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
                      ? "WebP olarak sıkıştırılıp yüklendi ✓"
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

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => goToStep(0)}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-navy transition hover:border-electric"
              >
                <ArrowLeft className="h-4 w-4" />
                Geri
              </button>
              <button
                type="button"
                disabled={!isStep1Valid}
                onClick={() => goToStep(2)}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-extrabold text-white transition hover:bg-electric-dark disabled:opacity-50"
              >
                Devam Et: Özet &amp; Kaydet
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            {/* Compact Verification Summary */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-navy">{title}</span>
                <span className="rounded-full bg-digital-green/15 px-2.5 py-0.5 font-extrabold text-navy">
                  Kadran Fotoğrafı ✓
                </span>
              </div>

              {selectedSubOptions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedSubOptions.map((sub) => (
                    <span
                      key={sub.id}
                      className="rounded-lg bg-electric/10 px-2 py-0.5 text-[11px] font-bold text-electric"
                    >
                      {sub.name}
                    </span>
                  ))}
                </div>
              )}

              {requiresFaultResolution && faultResolution.trim() && (
                <p className="rounded-xl bg-amber-warn/10 px-3 py-2 text-[11px] font-semibold text-navy">
                  <strong>Arıza Çözümü:</strong> {faultResolution.trim()}
                </p>
              )}

              <p className="font-semibold text-slate-muted">
                İşlem KM:{" "}
                <strong className="text-navy">
                  {Number(kmAtService || 0).toLocaleString("tr-TR")} km
                </strong>
                {partsSummary.trim() ? ` • ${partsSummary.trim()}` : ""}
              </p>
            </div>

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
                    onClick={() => {
                      setKmWarningPrompt(null);
                      setStep(1);
                    }}
                    className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-navy"
                  >
                    Kilometreyi Düzelt
                  </button>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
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

              <div>
                <label className="block text-xs font-bold text-navy">
                  Sonraki Bakım Tarihi (Opsiyonel)
                </label>
                <input
                  type="date"
                  value={nextServiceDate}
                  onChange={(e) => setNextServiceDate(e.target.value)}
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-navy">
                    Müşteri WhatsApp Tel (Opsiyonel)
                  </label>
                  {customerPhone.trim().length > 0 && (
                    <span
                      className={`text-[10px] font-bold ${
                        isValidTrMobilePhone(customerPhone)
                          ? "text-digital-green"
                          : "text-[#EF4444]"
                      }`}
                    >
                      {isValidTrMobilePhone(customerPhone)
                        ? "Hazır ✓"
                        : "05XX XXX XX XX (11 hane)"}
                    </span>
                  )}
                </div>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={14}
                  value={customerPhone}
                  onChange={(e) =>
                    setCustomerPhone(formatTrMobileInput(e.target.value))
                  }
                  placeholder="05XX XXX XX XX (Kaydedilmez)"
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy">
                  Teknisyen Notu (Opsiyonel)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Kısa ek not..."
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-navy focus:border-electric focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-navy transition hover:border-electric"
              >
                <ArrowLeft className="h-4 w-4" />
                Geri
              </button>
              <button
                type="button"
                disabled={submitting || !isStep0Valid || !isStep1Valid}
                onClick={() => submitRecord(false)}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-digital-green px-5 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-50"
              >
                <CheckCircle2 className="h-5 w-5" />
                {submitting
                  ? "Kaydediliyor..."
                  : "Bakımı Kaydet & İş Emrini Kapat"}
              </button>
            </div>
          </div>
        )}
      </Stepper>
    </div>
  );
}
