"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Plus,
  Wrench,
  X,
} from "lucide-react";
import {
  compressAndUploadEvidenceDetailed,
  type ClientOdometerVerification,
} from "@/lib/image-compress";
import {
  formatTrMobileInput,
  isValidTrMobilePhone,
} from "@/lib/format-validation";
import {
  buildMultiCategoryTitle,
  type MaintenanceCategoryGroup,
} from "@/lib/maintenance-categories";
import { Stepper, type StepperStep } from "@/components/bits/Stepper";
import { MaintenanceCategoryBadges } from "@/components/vehicle/MaintenanceCategoryBadges";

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
  isPro: boolean;
  defaultTechnicianName: string;
  technicians: Array<{ id: string; fullName: string; specialty: string | null }>;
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

export function QuickMaintenanceForm({
  sessionId,
  currentVehicleKm,
  categories,
  isPro,
  defaultTechnicianName,
  technicians,
  onCompleted,
}: QuickMaintenanceFormProps) {
  const firstParent = categories[0] ?? null;

  const [step, setStep] = useState(0);
  const [activeTabId, setActiveTabId] = useState<string>(firstParent?.id ?? "");
  const [selectedSubsByParent, setSelectedSubsByParent] = useState<
    Record<string, string[]>
  >({});
  const [generalCategoryIds, setGeneralCategoryIds] = useState<string[]>([]);
  const [titleOverride, setTitleOverride] = useState<string | null>(null);
  const [nextKmOverride, setNextKmOverride] = useState<string | null>(null);

  const [partsSummary, setPartsSummary] = useState("");
  const [faultResolution, setFaultResolution] = useState("");
  const [description, setDescription] = useState("");
  const [kmAtService, setKmAtService] = useState(String(currentVehicleKm));
  const [nextServiceDate, setNextServiceDate] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [technicianId, setTechnicianId] = useState("");

  const [odometerPhotoUrl, setOdometerPhotoUrl] = useState("");
  const [odometerVerification, setOdometerVerification] =
    useState<ClientOdometerVerification | null>(null);
  const [earlyKmWarningAck, setEarlyKmWarningAck] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [kmWarningPrompt, setKmWarningPrompt] = useState<{
    previousMaxKm: number;
    message: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeCategory =
    categories.find((c) => c.id === activeTabId) ?? firstParent;
  const subOptions = activeCategory?.children ?? [];
  const activeSubIds = activeCategory
    ? selectedSubsByParent[activeCategory.id] ?? []
    : [];
  const activeIsGeneral = activeCategory
    ? generalCategoryIds.includes(activeCategory.id)
    : false;

  const selectedGroups: MaintenanceCategoryGroup[] = useMemo(() => {
    const groups: MaintenanceCategoryGroup[] = [];
    for (const cat of categories) {
      const pickedSubIds = selectedSubsByParent[cat.id] ?? [];
      const pickedItems = cat.children
        .filter((c) => pickedSubIds.includes(c.id))
        .map((c) => c.name);
      const isGeneral = generalCategoryIds.includes(cat.id);

      if (pickedItems.length > 0 || isGeneral) {
        groups.push({
          categoryId: cat.id,
          categorySlug: cat.slug,
          categoryName: cat.name,
          items: pickedItems,
          faultNote:
            cat.allowFreeText && faultResolution.trim().length > 0
              ? faultResolution.trim()
              : null,
        });
      }
    }
    return groups;
  }, [categories, selectedSubsByParent, generalCategoryIds, faultResolution]);

  const hasFaultSelected = useMemo(() => {
    return categories.some((cat) => {
      if (!cat.allowFreeText) return false;
      const subCount = (selectedSubsByParent[cat.id] ?? []).length;
      return subCount > 0 || generalCategoryIds.includes(cat.id);
    });
  }, [categories, selectedSubsByParent, generalCategoryIds]);

  const autoTitle = useMemo(() => {
    if (selectedGroups.length > 0) {
      return buildMultiCategoryTitle(selectedGroups);
    }
    return activeCategory?.name ?? "Periyodik Bakım";
  }, [selectedGroups, activeCategory]);

  const title = titleOverride ?? autoTitle;

  const autoNextServiceKm = useMemo(() => {
    const parsedKm = Number(kmAtService) || currentVehicleKm;
    const selectedCatWithInterval = categories.find(
      (cat) =>
        cat.defaultIntervalKm !== null &&
        ((selectedSubsByParent[cat.id] ?? []).length > 0 ||
          generalCategoryIds.includes(cat.id))
    );
    const interval =
      selectedCatWithInterval?.defaultIntervalKm ??
      activeCategory?.defaultIntervalKm ??
      null;
    return interval ? String(parsedKm + interval) : "";
  }, [
    kmAtService,
    currentVehicleKm,
    categories,
    selectedSubsByParent,
    generalCategoryIds,
    activeCategory,
  ]);

  const nextServiceKm = nextKmOverride ?? autoNextServiceKm;

  function toggleSubOption(cat: CategoryOption, sub: SubCategoryOption) {
    setError(null);
    setSelectedSubsByParent((prev) => {
      const current = prev[cat.id] ?? [];
      const exists = current.includes(sub.id);
      const nextList = exists
        ? current.filter((id) => id !== sub.id)
        : [...current, sub.id];
      return { ...prev, [cat.id]: nextList };
    });
  }

  function toggleGeneralCategory(catId: string) {
    setError(null);
    setGeneralCategoryIds((prev) =>
      prev.includes(catId)
        ? prev.filter((id) => id !== catId)
        : [...prev, catId]
    );
  }

  function removeCategoryGroup(catId: string) {
    setSelectedSubsByParent((prev) => {
      const copy = { ...prev };
      delete copy[catId];
      return copy;
    });
    setGeneralCategoryIds((prev) => prev.filter((id) => id !== catId));
  }

  const parsedKmAtService = Number(kmAtService);
  const isLowerThanCurrent =
    kmAtService.trim() !== "" &&
    Number.isFinite(parsedKmAtService) &&
    currentVehicleKm > 0 &&
    parsedKmAtService < currentVehicleKm;

  const isNextKmInvalid =
    nextServiceKm.trim() !== "" &&
    Number.isFinite(Number(nextServiceKm)) &&
    Number(nextServiceKm) <= (Number.isFinite(parsedKmAtService) ? parsedKmAtService : 0);

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    setOdometerVerification(null);
    try {
      const expectedKmNum = Number(kmAtService);
      const result = await compressAndUploadEvidenceDetailed(file, "odometer", {
        expectedKm:
          Number.isFinite(expectedKmNum) && expectedKmNum > 0
            ? expectedKmNum
            : undefined,
      });
      setOdometerPhotoUrl(result.url);
      setOdometerVerification(result.verification);
    } catch (err) {
      setOdometerPhotoUrl("");
      setOdometerVerification(null);
      setError(
        err instanceof Error ? err.message : "Kadran fotoğrafı yüklenemedi."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  const isStep0Valid =
    title.trim().length >= 2 &&
    (selectedGroups.length > 0 || titleOverride !== null) &&
    (!hasFaultSelected || faultResolution.trim().length >= 5);

  const isStep1Valid =
    Boolean(odometerPhotoUrl) &&
    !uploading &&
    kmAtService.trim() !== "" &&
    (!isLowerThanCurrent || earlyKmWarningAck);

  function goToStep(next: number) {
    setError(null);
    if (next > 0 && !isStep0Valid) {
      if (hasFaultSelected && faultResolution.trim().length < 5) {
        setError(
          "Arıza seçildiğinde en az 5 karakterlik Arıza Tespiti ve Çözüm yazılmalıdır."
        );
      } else {
        setError("Lütfen en az bir işlem kategorisi/kalemi seçin.");
      }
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
    if (hasFaultSelected && faultResolution.trim().length < 5) {
      setStep(0);
      setError("Arıza Tespiti ve Yapılan Çözüm alanı zorunludur.");
      return;
    }
    if (!odometerPhotoUrl) {
      setStep(1);
      setError("Servis bakım kaydında km kadranı fotoğrafı zorunludur.");
      return;
    }
    if (isNextKmInvalid) {
      setError(
        "Sonraki bakım kilometresi, mevcut işlem kilometresinden büyük olmalıdır."
      );
      return;
    }
    if (customerPhone.trim() && !isValidTrMobilePhone(customerPhone)) {
      setError(
        "Müşteri WhatsApp numarası 05 ile başlayan tam 11 hane olmalıdır (örn. 0532 123 45 67)."
      );
      return;
    }

    const allItemNames = selectedGroups.flatMap((g) => g.items);
    const combinedPartsSummary = [...allItemNames, partsSummary.trim()]
      .filter(Boolean)
      .join(" • ")
      .slice(0, 500);

    const combinedDescription = [
      hasFaultSelected && faultResolution.trim()
        ? `Arıza Tespit & Çözüm: ${faultResolution.trim()}`
        : "",
      description.trim(),
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1000);

    const firstSelectedCat =
      categories.find(
        (c) =>
          (selectedSubsByParent[c.id] ?? []).length > 0 ||
          generalCategoryIds.includes(c.id)
      ) ?? activeCategory;

    const firstSelectedSubId = firstSelectedCat
      ? (selectedSubsByParent[firstSelectedCat.id] ?? [])[0]
      : undefined;

    const primaryCategoryId =
      firstSelectedSubId ?? firstSelectedCat?.id ?? null;

    setSubmitting(true);
    try {
      const res = await fetch("/api/maintenance/service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workOrderSessionId: sessionId,
          categoryId: primaryCategoryId,
          categoryGroups: selectedGroups,
          title: title.trim().slice(0, 300),
          partsSummary: combinedPartsSummary || null,
          description: combinedDescription || null,
          kmAtService: Number(kmAtService),
          odometerPhotoUrl,
          nextServiceKm: nextServiceKm ? Number(nextServiceKm) : null,
          nextServiceDate: nextServiceDate || null,
          customerPhone: customerPhone.trim() || null,
          technicianId: isPro && technicianId ? technicianId : null,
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

  const totalSelectedCount =
    Object.values(selectedSubsByParent).reduce(
      (sum, arr) => sum + arr.length,
      0
    ) + generalCategoryIds.length;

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
          Birden fazla kategoriden işlem seçilebilir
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
            {/* Level 1: Multi-Category Tabs (persists selections across tabs) */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-muted">
                  1. Ana İşlem Kategorileri (Çoklu Kategori Seçilebilir)
                </p>
                {totalSelectedCount > 0 && (
                  <span className="rounded-full bg-digital-green/15 px-2.5 py-0.5 text-[11px] font-extrabold text-navy">
                    Toplam {totalSelectedCount} kalem
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {categories.map((cat) => {
                  const active = activeCategory?.id === cat.id;
                  const isFault = cat.allowFreeText;
                  const countInCat =
                    (selectedSubsByParent[cat.id] ?? []).length +
                    (generalCategoryIds.includes(cat.id) ? 1 : 0);

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setActiveTabId(cat.id);
                        setError(null);
                      }}
                      className={`relative inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                        active
                          ? isFault
                            ? "border-amber-warn bg-amber-warn text-white shadow-xs"
                            : "border-navy bg-navy text-white shadow-xs"
                          : countInCat > 0
                            ? "border-electric bg-electric/10 text-navy"
                            : "border-slate-200 bg-white text-navy hover:border-electric"
                      }`}
                    >
                      <span>{cat.name}</span>
                      {countInCat > 0 && (
                        <span
                          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold ${
                            active
                              ? "bg-white text-navy"
                              : "bg-electric text-white"
                          }`}
                        >
                          {countInCat}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Level 2: Multi-Select Sub-Options for the Active Tab */}
            {activeCategory && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-muted">
                    2. {activeCategory.name} Seçenekleri
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleGeneralCategory(activeCategory.id)}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-extrabold transition ${
                      activeIsGeneral
                        ? "border-digital-green bg-digital-green text-white"
                        : "border-slate-200 bg-cloud text-navy hover:border-electric"
                    }`}
                  >
                    {activeIsGeneral ? (
                      <>
                        <Check className="h-3 w-3" />
                        Genel {activeCategory.name} Eklendi
                      </>
                    ) : (
                      <>
                        <Plus className="h-3 w-3" />
                        Genel Olarak Ekle
                      </>
                    )}
                  </button>
                </div>

                {subOptions.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {subOptions.map((sub) => {
                      const checked = activeSubIds.includes(sub.id);
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => toggleSubOption(activeCategory, sub)}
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
                ) : (
                  <p className="text-xs font-medium text-slate-muted">
                    Alt seçenek bulunmuyor; yukarıdaki &ldquo;Genel Olarak
                    Ekle&rdquo; ile ekleyebilirsiniz.
                  </p>
                )}
              </div>
            )}

            {/* Selected Multi-Category Basket */}
            {selectedGroups.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-electric/30 bg-white p-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-electric">
                    Seçilen İşlemler (Kategorili Özet)
                  </p>
                  <span className="text-[11px] font-bold text-slate-muted">
                    {selectedGroups.length} kategori
                  </span>
                </div>

                <div className="space-y-2">
                  {selectedGroups.map((group) => (
                    <div
                      key={group.categoryId}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-100 bg-cloud px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-navy">
                          {group.categoryName}
                        </p>
                        <p className="text-[11px] font-semibold text-slate-muted">
                          {group.items.length > 0
                            ? group.items.join(" • ")
                            : "Genel işlem"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCategoryGroup(group.categoryId)}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-muted hover:bg-white hover:text-[#EF4444]"
                        aria-label={`${group.categoryName} grubunu kaldır`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Arıza Required Diagnostic & Resolution Field (whenever Arıza is in the basket) */}
            {hasFaultSelected && (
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
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-navy">
                    İşlem Başlığı
                  </label>
                  {titleOverride !== null && (
                    <button
                      type="button"
                      onClick={() => setTitleOverride(null)}
                      className="text-[11px] font-bold text-electric underline"
                    >
                      Otomatik Oluştur
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  required
                  value={title}
                  onChange={(e) => setTitleOverride(e.target.value)}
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
                  const nextVal = e.target.value;
                  setKmAtService(nextVal);
                  setKmWarningPrompt(null);
                  setEarlyKmWarningAck(false);
                  const nextNum = Number(nextVal);
                  if (
                    nextKmOverride !== null &&
                    Number.isFinite(nextNum) &&
                    Number(nextKmOverride) <= nextNum
                  ) {
                    setNextKmOverride(null);
                  }
                }}
                className={`mt-1 min-h-12 w-full rounded-xl border bg-white px-3.5 text-sm font-bold text-navy focus:outline-none ${
                  isLowerThanCurrent
                    ? "border-amber-warn focus:border-amber-warn"
                    : "border-slate-300 focus:border-electric"
                }`}
              />
              {isLowerThanCurrent && (
                <div className="mt-2 space-y-2 rounded-2xl border-2 border-amber-warn bg-amber-warn/10 p-3.5">
                  <div className="flex items-start gap-2 text-xs font-bold text-navy">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-warn" />
                    <span>
                      Girilen kilometre ({parsedKmAtService.toLocaleString("tr-TR")} km),
                      aracın önceki kayıtlı kilometresinden (
                      {currentVehicleKm.toLocaleString("tr-TR")} km) düşük!
                      Hatalı yazdıysanız şimdi düzeltin.
                    </span>
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-navy">
                    <input
                      type="checkbox"
                      checked={earlyKmWarningAck}
                      onChange={(e) => setEarlyKmWarningAck(e.target.checked)}
                      className="h-4 w-4 rounded border-amber-warn accent-amber-warn"
                    />
                    <span>
                      Kadran gerçekten bu değerde — KM Uyarısı bayrağı ile devam
                      etmek istiyorum.
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Mandatory Odometer Photo */}
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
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
                      {uploading
                        ? "Kadran doğrulanıyor ve sıkıştırılıyor..."
                        : odometerPhotoUrl
                          ? "Sıkıştırılıp güvenle kaydedildi ✓"
                          : "Gerçek araç gösterge panelini net çekin."}
                    </p>
                  </div>
                </div>

                <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-cloud px-4 text-xs font-bold text-navy transition hover:border-electric">
                  <Camera className="h-4 w-4 text-electric" />
                  <span>
                    {uploading
                      ? "Doğrulanıyor..."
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
                        const detectedStr = String(odometerVerification.detectedKm);
                        setKmAtService(detectedStr);
                        setEarlyKmWarningAck(false);
                        setNextKmOverride(null);
                        setOdometerVerification({
                          ...odometerVerification,
                          status: "VERIFIED",
                          reasonTr: `Kadran doğrulandı (${odometerVerification.detectedKm!.toLocaleString("tr-TR")} km).`,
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
            {/* Categorized Verification Summary */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-navy">{title}</span>
                <span className="rounded-full bg-digital-green/15 px-2.5 py-0.5 font-extrabold text-navy">
                  Kadran Fotoğrafı ✓
                </span>
              </div>

              <MaintenanceCategoryBadges groups={selectedGroups} />

              <p className="pt-1 font-semibold text-slate-muted">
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
                  onChange={(e) => setNextKmOverride(e.target.value)}
                  className={`mt-1 min-h-12 w-full rounded-xl border bg-white px-3.5 text-sm font-semibold text-navy focus:outline-none ${
                    isNextKmInvalid
                      ? "border-red-400 focus:border-red-500"
                      : "border-slate-300 focus:border-electric"
                  }`}
                />
                {isNextKmInvalid && (
                  <p className="mt-1 text-[11px] font-bold text-red-600">
                    Sonraki bakım KM, işlem KM&apos;sinden (
                    {parsedKmAtService.toLocaleString("tr-TR")} km) büyük olmalıdır.
                  </p>
                )}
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

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-navy">
                  İşlemi Yapan Usta
                </label>
                {isPro && technicians.length > 0 ? (
                  <select
                    value={technicianId}
                    onChange={(e) => setTechnicianId(e.target.value)}
                    className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                  >
                    <option value="">
                      {defaultTechnicianName} (Hesap Sahibi)
                    </option>
                    {technicians.map((tech) => (
                      <option key={tech.id} value={tech.id}>
                        {tech.fullName}
                        {tech.specialty ? ` (${tech.specialty})` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="mt-1 flex min-h-12 items-center rounded-xl border border-slate-200 bg-cloud px-3.5 text-xs font-bold text-navy">
                    {defaultTechnicianName}
                    {!isPro ? " (Basic hesap sahibi)" : ""}
                  </p>
                )}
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
                disabled={
                  submitting || !isStep0Valid || !isStep1Valid || isNextKmInvalid
                }
                onClick={() => submitRecord(earlyKmWarningAck)}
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
