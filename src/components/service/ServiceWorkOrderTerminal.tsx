"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CarFront,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Lock,
  MessageCircle,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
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
  formatTrMobileInput,
  FUEL_TYPE_OPTIONS,
  hasForbiddenVinChars,
  isValidIsoVin,
  isValidTrMobilePhone,
  isValidTrPlate,
  normalizeVinInput,
  sanitizePlateInput,
  toWhatsAppTrNumber,
  type FuelTypeCode,
} from "@/lib/vehicle-validation";
import type { ZeroKnowledgeSessionView } from "@/lib/work-order-access";
import { MaintenanceCategoryBadges } from "@/components/vehicle/MaintenanceCategoryBadges";
import { VehicleHeroCard } from "@/components/vehicle/VehicleHeroCard";
import { CameraOcrScanner } from "@/components/service/CameraOcrScanner";
import {
  QuickMaintenanceForm,
  type CategoryOption,
  type WhatsappShareResult,
} from "@/components/service/QuickMaintenanceForm";

interface ServiceWorkOrderTerminalProps {
  initialSessions: ZeroKnowledgeSessionView[];
  categories: CategoryOption[];
  serviceName: string;
  isPro: boolean;
  defaultTechnicianName: string;
  technicians: Array<{ id: string; fullName: string; specialty: string | null }>;
  showDevHint: boolean;
}

export function ServiceWorkOrderTerminal({
  initialSessions,
  categories,
  serviceName,
  isPro,
  defaultTechnicianName,
  technicians,
  showDevHint,
}: ServiceWorkOrderTerminalProps) {
  const router = useRouter();
  const [sessions, setSessions] =
    useState<ZeroKnowledgeSessionView[]>(initialSessions);
  const [banner, setBanner] = useState<{
    type: "info" | "warn" | "error";
    text: string;
  } | null>(null);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [whatsappShare, setWhatsappShare] =
    useState<WhatsappShareResult | null>(null);
  const [sharePhone, setSharePhone] = useState("");
  const [copied, setCopied] = useState(false);
  const [consentInvites, setConsentInvites] = useState<
    Record<string, { fullUrl: string; whatsappMessage: string }>
  >({});
  const [inviteBusyId, setInviteBusyId] = useState<string | null>(null);
  const [refreshingSessions, setRefreshingSessions] = useState(false);

  // First-time Service Vehicle Onboarding Card State
  const [pendingOnboard, setPendingOnboard] = useState<{
    vin: string;
    plate: string;
  } | null>(null);
  const [onboardVin, setOnboardVin] = useState("");
  const [onboardPlate, setOnboardPlate] = useState("");
  const [onboardBrandSelect, setOnboardBrandSelect] = useState("Volkswagen");
  const [onboardCustomBrand, setOnboardCustomBrand] = useState("");
  const [onboardModelSelect, setOnboardModelSelect] = useState("");
  const [onboardCustomModel, setOnboardCustomModel] = useState("");
  const [onboardYear, setOnboardYear] = useState("2022");
  const [onboardFuel, setOnboardFuel] = useState<FuelTypeCode>("BENZIN");
  const [onboardBody, setOnboardBody] = useState<StudioBodyType>("SEDAN");
  const [onboardBusy, setOnboardBusy] = useState(false);
  const [onboardError, setOnboardError] = useState<string | null>(null);
  const [confirmPlateReassignment, setConfirmPlateReassignment] = useState(false);
  const [plateConflictPrompt, setPlateConflictPrompt] = useState<{
    vin: string;
    plate: string;
    conflictVehicleLabel: string;
    message: string;
  } | null>(null);
  const [unclaimedPlateMismatch, setUnclaimedPlateMismatch] = useState<{
    sessionId: string;
    newPlate: string;
  } | null>(null);
  const [updatingPlateBusy, setUpdatingPlateBusy] = useState(false);

  const isOnboardOtherBrand = onboardBrandSelect === OTHER_BRAND_VALUE;
  const onboardModels = isOnboardOtherBrand
    ? []
    : getModelsByBrand(onboardBrandSelect);
  const isOnboardOtherModel =
    isOnboardOtherBrand || onboardModelSelect === OTHER_MODEL_VALUE;
  const resolvedOnboardBrand = isOnboardOtherBrand
    ? onboardCustomBrand.trim()
    : onboardBrandSelect;
  const resolvedOnboardModel = isOnboardOtherModel
    ? onboardCustomModel.trim()
    : onboardModelSelect;
  const onboardVisual = resolveVehicleVisual(
    resolvedOnboardBrand || "Araç",
    resolvedOnboardModel || "",
    onboardBody
  );

  async function handleOpenSession(payload: {
    vin?: string;
    plate?: string;
  }): Promise<"opened" | "not_found" | "error"> {
    setBanner(null);
    setWhatsappShare(null);
    setOnboardError(null);
    setPlateConflictPrompt(null);
    setUnclaimedPlateMismatch(null);

    try {
      const res = await fetch("/api/work-orders/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.status === 404 && data.code === "VEHICLE_NOT_FOUND") {
        const cleanVin = normalizeVinInput(payload.vin ?? "");
        const cleanPlate = sanitizePlateInput(payload.plate ?? "");
        setPendingOnboard({ vin: cleanVin, plate: cleanPlate });
        setConfirmPlateReassignment(false);
        setOnboardVin(cleanVin);
        setOnboardPlate(cleanPlate);
        setOnboardBrandSelect("Volkswagen");
        setOnboardCustomBrand("");
        setOnboardModelSelect("");
        setOnboardCustomModel("");
        setOnboardYear("2022");
        setOnboardFuel("BENZIN");
        setOnboardBody("SEDAN");
        return "not_found";
      }

      if (res.status === 409 && data.code === "PLATE_BELONGS_TO_DIFFERENT_VIN") {
        setPlateConflictPrompt({
          vin: normalizeVinInput(payload.vin ?? ""),
          plate: sanitizePlateInput(payload.plate ?? ""),
          conflictVehicleLabel: String(data.conflictVehicleLabel ?? "kayıtlı araç"),
          message:
            data.error ??
            "Bu plaka sistemde farklı bir şase numarasına kayıtlı.",
        });
        return "error";
      }

      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.error ?? "İş emri oturumu açılamadı.",
        });
        return "error";
      }

      setPendingOnboard(null);
      setConfirmPlateReassignment(false);
      const opened = data.session as ZeroKnowledgeSessionView;
      setSessions((prev) => [
        opened,
        ...prev.filter((s) => s.sessionId !== opened.sessionId),
      ]);

      if (data.plateChangeDetected && data.plateChangeMode === "UNCLAIMED_MISMATCH") {
        const cleanPlate = sanitizePlateInput(payload.plate ?? "");
        if (cleanPlate) {
          setUnclaimedPlateMismatch({
            sessionId: opened.sessionId,
            newPlate: cleanPlate,
          });
        }
        setBanner({
          type: "warn",
          text: "Bu şase numarası sistemde farklı bir plaka ile kayıtlı. Doğruysa aşağıdaki butonla yeni plakayı güncelleyebilirsiniz.",
        });
      } else if (data.plateChangeDetected) {
        setBanner({
          type: "warn",
          text: "Aynı şase farklı bir plaka ile okutuldu. Araç sahibine plaka değişikliği onay uyarısı gönderildi.",
        });
      } else {
        setBanner({
          type: "info",
          text: "Geçici iş emri oturumu açıldı. Ham şase ve plaka ekranda gösterilmez.",
        });
      }

      router.refresh();
      return "opened";
    } catch {
      setBanner({ type: "error", text: "Sunucuya bağlanılamadı." });
      return "error";
    }
  }

  async function handleOnboardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOnboardError(null);

    if (!isValidIsoVin(onboardVin)) {
      setOnboardError(
        hasForbiddenVinChars(onboardVin)
          ? "Şase No (VIN) içinde I, O ve Q harfleri kullanılamaz."
          : "Şase No (VIN) tam 17 haneli olmalıdır."
      );
      return;
    }
    if (!isValidTrPlate(onboardPlate)) {
      setOnboardError(
        "Plaka Türkiye formatına uygun olmalıdır (örn. 34ABC123)."
      );
      return;
    }
    if (resolvedOnboardBrand.length < 2 || resolvedOnboardModel.length < 1) {
      setOnboardError("Lütfen marka ve model bilgilerini eksiksiz seçiniz.");
      return;
    }

    setOnboardBusy(true);
    try {
      const res = await fetch("/api/work-orders/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vin: onboardVin,
          plate: onboardPlate,
          brand: resolvedOnboardBrand,
          model: resolvedOnboardModel,
          year: Number(onboardYear),
          fuelType: onboardFuel,
          bodyType: onboardBody,
          confirmPlateReassignment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.canConfirmPlateReassignment) {
          setConfirmPlateReassignment(true);
        }
        setOnboardError(data.error ?? "Araç sisteme eklenemedi.");
        return;
      }

      const opened = data.session as ZeroKnowledgeSessionView;
      // Zero-Knowledge: wipe raw onboarding VIN/plate immediately once session opens
      setPendingOnboard(null);
      setConfirmPlateReassignment(false);
      setOnboardVin("");
      setOnboardPlate("");
      setOnboardModelSelect("");
      setOnboardCustomBrand("");
      setOnboardCustomModel("");
      setSessions((prev) => [
        opened,
        ...prev.filter((s) => s.sessionId !== opened.sessionId),
      ]);
      setBanner({
        type: "info",
        text: data.newlyOnboarded
          ? "Araç ilk kez şifreli olarak sisteme eklendi ve bakım oturumu açıldı. Müşteri üye olana dek kayıt ortak havuzda diğer servislere gizli kalır."
          : "Mevcut araç üzerinden bakım oturumu açıldı.",
      });
      router.refresh();
    } catch {
      setOnboardError("Sunucuya bağlanılamadı.");
    } finally {
      setOnboardBusy(false);
    }
  }

  async function handleCloseSession(sessionId: string) {
    setClosingId(sessionId);
    setBanner(null);
    try {
      const res = await fetch(`/api/work-orders/${sessionId}/close`, {
        method: "POST",
      });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.sessionId !== sessionId));
        setBanner({
          type: "info",
          text: "Araç teslim edildi. İş emri oturumu kapatıldı ve erişim sonlandırıldı.",
        });
        router.refresh();
      }
    } finally {
      setClosingId(null);
    }
  }

  function handleMaintenanceCompleted(result: {
    sessionId: string;
    kmWarning: boolean;
    whatsappShare: WhatsappShareResult | null;
  }) {
    setSessions((prev) =>
      prev.filter((s) => s.sessionId !== result.sessionId)
    );
    setWhatsappShare(result.whatsappShare);
    setSharePhone(
      result.whatsappShare?.initialCustomerPhone
        ? formatTrMobileInput(result.whatsappShare.initialCustomerPhone)
        : ""
    );
    setCopied(false);
    setBanner({
      type: result.kmWarning ? "warn" : "info",
      text: result.kmWarning
        ? "Bakım kaydı KM uyarısı ile eklendi, geçici iş emri oturumu kapatıldı."
        : "Bakım kaydı doğrulandı, anonim rapora işlendi ve geçici iş emri oturumu kapatıldı.",
    });
    router.refresh();
  }

  async function copyWhatsappText() {
    if (!whatsappShare) return;
    await navigator.clipboard.writeText(whatsappShare.messageText);
    setCopied(true);
  }

  return (
    <div className="space-y-6">
      <CameraOcrScanner
        onOpenSession={handleOpenSession}
        showDevHint={showDevHint}
      />

      {/* Service-First Vehicle Onboarding Confirmation Card */}
      {pendingOnboard && (
        <form
          onSubmit={handleOnboardSubmit}
          className="space-y-4 rounded-3xl border-2 border-electric bg-white p-5 shadow-md sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-electric/10 text-electric">
                <CarFront className="h-5 w-5" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-warn/15 px-2.5 py-0.5 text-[11px] font-extrabold text-navy">
                  İlk Kez Karşılaşılan Araç
                </span>
                <h3 className="mt-1 text-base font-extrabold text-navy sm:text-lg">
                  Bu araç sistemde kayıtlı değil — Sisteme ilk kez ekleyip bakım
                  başlatın
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPendingOnboard(null)}
              aria-label="Kapat"
              className="rounded-xl p-2 text-slate-muted hover:bg-cloud hover:text-navy"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {onboardError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
              {onboardError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-navy">
                  Şase No / VIN (17 Hane Zorunlu)
                </label>
                <span
                  className={`text-[11px] font-bold ${
                    isValidIsoVin(onboardVin)
                      ? "text-digital-green"
                      : "text-amber-warn"
                  }`}
                >
                  {isValidIsoVin(onboardVin)
                    ? "17 Hane Geçerli ✓"
                    : `${onboardVin.length}/17 (I, O, Q hariç)`}
                </span>
              </div>
              <input
                type="text"
                required
                maxLength={17}
                value={onboardVin}
                onChange={(e) => setOnboardVin(normalizeVinInput(e.target.value))}
                placeholder="WVWZZZ1KZAW123456"
                className={`mt-1 min-h-12 w-full rounded-xl border bg-white px-3.5 font-mono text-sm font-bold text-navy focus:outline-none ${
                  hasForbiddenVinChars(onboardVin)
                    ? "border-[#EF4444] focus:border-[#EF4444]"
                    : "border-slate-300 focus:border-electric"
                }`}
              />
              {hasForbiddenVinChars(onboardVin) && (
                <p className="mt-1 text-[11px] font-bold text-[#EF4444]">
                  ISO standartlarında şase numarasında I, O ve Q harfleri
                  bulunmaz.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-navy">
                  Plaka (Zorunlu)
                </label>
                {onboardPlate.length > 0 && (
                  <span
                    className={`text-[11px] font-bold ${
                      isValidTrPlate(onboardPlate)
                        ? "text-digital-green"
                        : "text-[#EF4444]"
                    }`}
                  >
                    {isValidTrPlate(onboardPlate)
                      ? "Geçerli Plaka ✓"
                      : "Örn. 34ABC123"}
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                maxLength={9}
                value={onboardPlate}
                onChange={(e) =>
                  setOnboardPlate(sanitizePlateInput(e.target.value))
                }
                placeholder="34ABC123"
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-navy focus:border-electric focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">Marka</label>
              <select
                value={onboardBrandSelect}
                onChange={(e) => {
                  const nextBrand = e.target.value;
                  setOnboardBrandSelect(nextBrand);
                  setOnboardModelSelect("");
                  setOnboardCustomModel("");
                  if (nextBrand !== OTHER_BRAND_VALUE) {
                    setOnboardCustomBrand("");
                  }
                }}
                className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
              >
                {TR_BRAND_NAMES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
                <option value={OTHER_BRAND_VALUE}>Diğer Marka</option>
              </select>
              {isOnboardOtherBrand && (
                <input
                  type="text"
                  required
                  value={onboardCustomBrand}
                  onChange={(e) => setOnboardCustomBrand(e.target.value)}
                  placeholder="Marka adını yazın..."
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-navy">Model</label>
              {!isOnboardOtherBrand ? (
                <select
                  required
                  value={onboardModelSelect}
                  onChange={(e) => {
                    const nextModel = e.target.value;
                    setOnboardModelSelect(nextModel);
                    if (nextModel && nextModel !== OTHER_MODEL_VALUE) {
                      const matched = onboardModels.find(
                        (m) => m.name === nextModel
                      );
                      if (matched) setOnboardBody(matched.bodyType);
                    }
                  }}
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                >
                  <option value="">Model seçin...</option>
                  {onboardModels.map((m) => (
                    <option key={m.name} value={m.name}>
                      {m.name} ({BODY_TYPE_LABELS[m.bodyType]})
                    </option>
                  ))}
                  <option value={OTHER_MODEL_VALUE}>Diğer Model</option>
                </select>
              ) : null}

              {isOnboardOtherModel && (
                <input
                  type="text"
                  required
                  value={onboardCustomModel}
                  onChange={(e) => {
                    const next = e.target.value;
                    setOnboardCustomModel(next);
                    setOnboardBody(
                      inferBodyType(resolvedOnboardBrand, next, onboardBody)
                    );
                  }}
                  placeholder="Model adını yazın..."
                  className={`${
                    isOnboardOtherBrand ? "mt-1" : "mt-2"
                  } min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-navy focus:border-electric focus:outline-none`}
                />
              )}
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-cloud px-3.5 py-2 sm:col-span-2">
              <img
                src={onboardVisual.imageSrc}
                alt={onboardVisual.bodyLabel}
                className="h-12 w-20 rounded-xl bg-white object-contain p-1"
              />
              <div className="text-xs">
                <p className="font-extrabold text-navy">
                  {resolvedOnboardBrand || "Marka"}{" "}
                  {resolvedOnboardModel || "Model"}
                </p>
                <p className="font-semibold text-slate-muted">
                  Otomatik Kasa &amp; Görsel: {onboardVisual.bodyLabel}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <div>
                <label className="block text-xs font-bold text-navy">Yıl</label>
                <input
                  type="number"
                  min={1980}
                  max={2028}
                  required
                  value={onboardYear}
                  onChange={(e) => setOnboardYear(e.target.value)}
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-navy focus:border-electric focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-navy">
                  Yakıt Tipi
                </label>
                <select
                  value={onboardFuel}
                  onChange={(e) =>
                    setOnboardFuel(e.target.value as FuelTypeCode)
                  }
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-navy focus:border-electric focus:outline-none sm:text-sm"
                >
                  {FUEL_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-navy">
                  Kasa Tipi
                </label>
                <select
                  value={onboardBody}
                  onChange={(e) =>
                    setOnboardBody(e.target.value as StudioBodyType)
                  }
                  className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-navy focus:border-electric focus:outline-none sm:text-sm"
                >
                  {(Object.keys(BODY_TYPE_LABELS) as StudioBodyType[]).map(
                    (bt) => (
                      <option key={bt} value={bt}>
                        {BODY_TYPE_LABELS[bt]}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-cloud px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <Lock className="h-4 w-4 shrink-0 text-digital-green" />
              {confirmPlateReassignment
                ? "Plaka devri onaylandı: eski araçtaki plaka arşive alınır, şase geçmişi korunur."
                : "Müşteri üye olup onay verene kadar bakım kaydı ortak havuzda diğer servislere gizli kalır."}
            </span>

            <button
              type="submit"
              disabled={
                onboardBusy ||
                !isValidIsoVin(onboardVin) ||
                !isValidTrPlate(onboardPlate) ||
                !resolvedOnboardBrand ||
                !resolvedOnboardModel
              }
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-electric px-5 text-xs font-extrabold text-white shadow-sm transition hover:bg-electric-dark disabled:opacity-50 sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              {onboardBusy
                ? "Ekleniyor..."
                : confirmPlateReassignment
                  ? "Plakayı Devret ve Yeni Aracı Kaydet"
                  : "Sisteme Ekle ve Bakım Oturumunu Başlat"}
            </button>
          </div>
        </form>
      )}

      {plateConflictPrompt && (
        <div className="space-y-3 rounded-3xl border-2 border-red-300 bg-red-50 p-5 text-xs text-navy">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="text-sm font-extrabold text-red-800">
                Şase / Plaka Uyuşmazlığı — Eski Araç Açılmadı
              </p>
              <p className="mt-1 font-medium text-red-900">
                {plateConflictPrompt.message}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingOnboard({
                  vin: plateConflictPrompt.vin,
                  plate: plateConflictPrompt.plate,
                });
                setOnboardVin(plateConflictPrompt.vin);
                setOnboardPlate(plateConflictPrompt.plate);
                setConfirmPlateReassignment(true);
                setOnboardBrandSelect("Volkswagen");
                setOnboardCustomBrand("");
                setOnboardModelSelect("");
                setOnboardCustomModel("");
                setPlateConflictPrompt(null);
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-electric px-4 text-xs font-extrabold text-white transition hover:bg-electric-dark"
            >
              Plaka Yeni Araca Devredildi — Yeni Araç Olarak Kaydet
            </button>
            <button
              type="button"
              onClick={() => setPlateConflictPrompt(null)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-navy"
            >
              Şase / Plakayı Kontrol Et
            </button>
          </div>
        </div>
      )}

      {unclaimedPlateMismatch && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-warn bg-amber-warn/10 px-4 py-3 text-xs text-navy">
          <span className="font-bold">
            Yeni okutulan plaka (
            <strong className="font-mono">{unclaimedPlateMismatch.newPlate}</strong>
            ) sahipsiz araç kaydındaki plakadan farklı.
          </span>
          <button
            type="button"
            disabled={updatingPlateBusy}
            onClick={async () => {
              setUpdatingPlateBusy(true);
              try {
                const res = await fetch(
                  `/api/work-orders/${unclaimedPlateMismatch.sessionId}/update-unclaimed-plate`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      plate: unclaimedPlateMismatch.newPlate,
                    }),
                  }
                );
                const data = await res.json();
                if (!res.ok) {
                  setBanner({
                    type: "error",
                    text: data.error ?? "Plaka güncellenemedi.",
                  });
                  return;
                }
                setUnclaimedPlateMismatch(null);
                setBanner({
                  type: "info",
                  text: "Sahipsiz aracın plaka kaydı güncellendi.",
                });
                router.refresh();
              } catch {
                setBanner({ type: "error", text: "Sunucu bağlantı hatası." });
              } finally {
                setUpdatingPlateBusy(false);
              }
            }}
            className="inline-flex min-h-10 items-center rounded-xl bg-amber-warn px-4 text-xs font-extrabold text-white disabled:opacity-60"
          >
            {updatingPlateBusy ? "Güncelleniyor..." : "Yeni Plakayı Güncelle"}
          </button>
        </div>
      )}

      {banner && (
        <div
          className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm font-semibold ${
            banner.type === "warn"
              ? "border-amber-warn/40 bg-amber-warn/10 text-navy"
              : banner.type === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-digital-green/30 bg-digital-green/10 text-navy"
          }`}
        >
          {banner.type === "warn" ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-warn" />
          ) : banner.type === "error" ? (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-digital-green" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* WhatsApp Summary & Customer Digital Approval Link */}
      {whatsappShare && (() => {
        const cleanSharePhone = sharePhone.trim();
        const waDigits = cleanSharePhone
          ? toWhatsAppTrNumber(cleanSharePhone)
          : null;
        const phoneHasError = cleanSharePhone.length > 0 && !waDigits;
        const computedWaUrl = waDigits
          ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
              whatsappShare.messageText
            )}`
          : whatsappShare.whatsappUrl;

        return (
          <section className="min-w-0 space-y-3 overflow-x-clip rounded-3xl border-2 border-digital-green bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-digital-green" />
                <h3 className="text-base font-extrabold text-navy">
                  Müşteri Onay Linki &amp; WhatsApp Özeti Hazır
                </h3>
              </div>
              <span className="rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
                7 Gün Geçerli
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-cloud p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-navy">
                  Müşteri Cep Telefonu (WhatsApp ile doğrudan açılır)
                </label>
                {cleanSharePhone.length > 0 && (
                  <span
                    className={`text-[11px] font-bold ${
                      waDigits ? "text-digital-green" : "text-[#EF4444]"
                    }`}
                  >
                    {waDigits
                      ? "11 Hane Hazır ✓"
                      : "05 ile başlayan 11 hane girin"}
                  </span>
                )}
              </div>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={14}
                value={sharePhone}
                onChange={(e) =>
                  setSharePhone(formatTrMobileInput(e.target.value))
                }
                placeholder="05XX XXX XX XX (Opsiyonel — veritabanına kaydedilmez)"
                className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-navy focus:border-electric focus:outline-none"
              />
            </div>

            <pre className="overflow-hidden whitespace-pre-wrap break-words rounded-2xl border border-slate-200 bg-cloud p-4 font-sans text-xs font-semibold leading-relaxed text-navy [overflow-wrap:anywhere]">
              {whatsappShare.messageText}
            </pre>

            <div className="flex flex-wrap gap-2.5">
              {phoneHasError ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-slate-300 px-4 text-xs font-extrabold text-slate-600"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp ile Müşteriye Gönder
                </button>
              ) : (
                <a
                  href={computedWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-digital-green px-4 text-xs font-extrabold text-white transition hover:brightness-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp ile Müşteriye Gönder
                </a>
              )}

              <button
                type="button"
                onClick={copyWhatsappText}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy transition hover:border-electric"
              >
                <Copy className="h-4 w-4" />
                {copied ? "Kopyalandı ✓" : "Mesajı Kopyala"}
              </button>

              <Link
                href={whatsappShare.approvalPath}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-4 text-xs font-bold text-white transition hover:bg-electric-dark"
              >
                <ExternalLink className="h-4 w-4" />
                Müşteri Onay Sayfasını Aç
              </Link>
            </div>
          </section>
        );
      })()}

      {/* Active Temporary WorkOrderSessions */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-navy">
            Aktif Servisteki Araç Oturumları ({sessions.length})
          </h2>
          <span className="text-xs font-semibold text-slate-muted">
            Ham Şase / Plaka Gizli
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm font-medium text-slate-muted">
            Şu anda açık iş emri oturumu yok. Yukarıdan kamera/OCR ile araç
            kabulü başlatın.
          </div>
        ) : (
          <div className="space-y-6">
            {sessions.map((s) => (
              <div
                key={s.sessionId}
                className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-muted">
                    <Clock className="h-4 w-4 text-electric" />
                    <span>
                      Oturum Bitiş:{" "}
                      {new Date(s.expiresAt).toLocaleTimeString("tr-TR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {s.vehicle.isUnclaimed && (
                      <span className="rounded-full bg-amber-warn/15 px-2.5 py-0.5 text-[11px] font-extrabold text-navy">
                        Müşteri Henüz Üye Değil (Yalnızca Servisinize Görünür)
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCloseSession(s.sessionId)}
                    disabled={closingId === s.sessionId}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy transition hover:border-red-300 hover:text-red-700 disabled:opacity-60"
                  >
                    {closingId === s.sessionId
                      ? "Kapatılıyor..."
                      : "İşlemsiz Teslim Et & Kapat"}
                  </button>
                </div>

                <VehicleHeroCard
                  brand={s.vehicle.brand}
                  model={s.vehicle.model}
                  year={s.vehicle.year}
                  bodyType={s.vehicle.bodyType}
                  currentKm={s.vehicle.currentKm}
                  zeroKnowledgeBadge="Plaka ve Şase Gizli Oturum"
                  nextServiceKm={s.vehicle.nextServiceKm}
                  verifiedLabel="Serviste Doğrulandı"
                />

                {/* 60s Quick Maintenance Form */}
                <QuickMaintenanceForm
                  sessionId={s.sessionId}
                  currentVehicleKm={s.vehicle.currentKm}
                  categories={categories}
                  isPro={isPro}
                  defaultTechnicianName={defaultTechnicianName}
                  technicians={technicians}
                  onCompleted={handleMaintenanceCompleted}
                />

                {/* BASIC Tier Lock Incentive Card */}
                {s.lockReason === "BASIC_TIER" &&
                  s.lockedOtherRecordsCount > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-electric/30 bg-electric/5 p-4">
                      <div className="flex items-start gap-3">
                        <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-electric text-white">
                          <Lock className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-navy">
                            {s.lockedOtherRecordsCount} adet geçmiş kaydı görmek
                            için Pro&apos;ya geç
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-slate-muted">
                            {serviceName} şu an Basic pakette. Yalnızca kendi
                            servis kayıtlarınız görüntülenir; diğer servis
                            kayıtları kilitlidir.
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-electric px-4 text-xs font-extrabold text-white">
                        <Sparkles className="h-4 w-4" />
                        90 Gün Pro Dene
                      </span>
                    </div>
                  )}

                {/* PRO: Unclaimed Vehicle Invite OR Missing Owner Consent */}
                {s.isProActive &&
                  ((s.lockReason === "NO_OWNER_CONSENT" &&
                    s.lockedOtherRecordsCount > 0) ||
                    s.vehicle.isUnclaimed) && (
                    <div className="space-y-3 rounded-2xl border border-amber-warn/40 bg-amber-warn/10 p-4 text-xs font-bold text-navy">
                      <div className="flex items-start gap-3">
                        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-warn" />
                        <span>
                          {s.vehicle.isUnclaimed
                            ? "Araç henüz bir kullanıcı hesabına bağlı değil. Müşteriyi bankoda tek tıkla davet ederek aracını sahiplenmesini ve geçmiş paylaşım izni vermesini sağlayabilirsiniz."
                            : `Araç sahibi geçmiş paylaşım iznini açmadığı için diğer servislere ait ${s.lockedOtherRecordsCount} kayıt gizlenmektedir.`}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={inviteBusyId === s.sessionId}
                          onClick={async () => {
                            setInviteBusyId(s.sessionId);
                            setBanner(null);
                            try {
                              const res = await fetch(
                                `/api/work-orders/${s.sessionId}/consent-invite`,
                                { method: "POST" }
                              );
                              const data = await res.json();
                              if (!res.ok) {
                                setBanner({
                                  type: "error",
                                  text: data.error ?? "Onay linki oluşturulamadı.",
                                });
                                return;
                              }
                              setConsentInvites((prev) => ({
                                ...prev,
                                [s.sessionId]: {
                                  fullUrl: data.fullUrl,
                                  whatsappMessage: data.whatsappMessage,
                                },
                              }));
                            } catch {
                              setBanner({
                                type: "error",
                                text: "Sunucu bağlantı hatası.",
                              });
                            } finally {
                              setInviteBusyId(null);
                            }
                          }}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-digital-green px-3.5 text-xs font-extrabold text-white transition hover:brightness-95 disabled:opacity-60"
                        >
                          <MessageCircle className="h-4 w-4" />
                          {inviteBusyId === s.sessionId
                            ? "Oluşturuluyor..."
                            : "Anlık Onay Linki Oluştur (WhatsApp)"}
                        </button>

                        <button
                          type="button"
                          disabled={refreshingSessions}
                          onClick={async () => {
                            setRefreshingSessions(true);
                            try {
                              const res = await fetch("/api/work-orders/active");
                              const data = await res.json();
                              if (res.ok && Array.isArray(data.sessions)) {
                                setSessions(data.sessions);
                              }
                            } finally {
                              setRefreshingSessions(false);
                            }
                          }}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-navy hover:border-electric disabled:opacity-60"
                        >
                          {refreshingSessions ? "Yenileniyor..." : "Geçmişi Yenile"}
                        </button>
                      </div>

                      {consentInvites[s.sessionId] && (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(
                              consentInvites[s.sessionId].whatsappMessage
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-extrabold text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            WhatsApp&apos;ta Aç
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(
                                consentInvites[s.sessionId].fullUrl
                              );
                              setCopied(true);
                              setTimeout(() => setCopied(false), 1800);
                            }}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-cloud px-3 text-xs font-bold text-navy"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {copied ? "Kopyalandı!" : "Linki Kopyala"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                {/* Visible Technical Maintenance History */}
                <div className="space-y-2.5">
                  <h3 className="text-sm font-extrabold text-navy">
                    Görüntülenebilen Teknik Geçmiş ({s.visibleRecords.length})
                  </h3>

                  {s.visibleRecords.length === 0 ? (
                    <p className="rounded-2xl border border-slate-100 bg-cloud px-4 py-3 text-xs font-medium text-slate-muted">
                      Bu araç için yetkiniz dahilinde görüntülenecek kayıt
                      bulunmuyor.
                    </p>
                  ) : (
                    s.visibleRecords.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-cloud px-4 py-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-navy">
                              {rec.title}
                            </p>
                            {rec.kmWarning && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-warn/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-warn">
                                <AlertTriangle className="h-3 w-3" />
                                KM Uyarısı
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-slate-muted">
                            {rec.serviceLabel} •{" "}
                            {rec.kmAtService.toLocaleString("tr-TR")} km •{" "}
                            {new Date(rec.performedAt).toLocaleDateString(
                              "tr-TR"
                            )}
                            {rec.isOwnServiceRecord && rec.performedByName
                              ? ` • Usta: ${rec.performedByName}`
                              : ""}
                          </p>
                          {rec.partsSummary && (
                            <p className="mt-0.5 text-xs font-medium text-navy">
                              Parça: {rec.partsSummary}
                            </p>
                          )}
                          <MaintenanceCategoryBadges groups={rec.categoryGroups} />
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            rec.isOwnServiceRecord
                              ? "bg-electric/10 text-electric"
                              : "bg-digital-green/15 text-navy"
                          }`}
                        >
                          {rec.isOwnServiceRecord ? "Sizin Kaydınız" : "Ağ Kaydı"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
