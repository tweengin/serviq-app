"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, ScanLine, ShieldCheck, StopCircle } from "lucide-react";
import {
  hasForbiddenVinChars,
  isValidIsoVin,
  isValidTrPlate,
  normalizeVinInput,
  sanitizePlateInput,
} from "@/lib/format-validation";

interface CameraOcrScannerProps {
  onOpenSession: (payload: {
    vin?: string;
    plate?: string;
  }) => Promise<"opened" | "not_found" | "error">;
  showDevHint?: boolean;
}

function extractTrPlateAndVin(rawText: string): {
  plate?: string;
  vin?: string;
} {
  const upper = rawText
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const compact = upper.replace(/\s+/g, "");

  // 17-character VIN (excluding I, O, Q)
  const vinMatch = compact.match(/[A-HJ-NPR-Z0-9]{17}/);
  // Turkish plate pattern: 2 digits + 1-3 letters + 2-4 digits
  const plateMatch = upper.match(/\b([0-8][0-9])\s*([A-Z]{1,3})\s*([0-9]{2,4})\b/);

  return {
    vin: vinMatch?.[0],
    plate: plateMatch ? `${plateMatch[1]}${plateMatch[2]}${plateMatch[3]}` : undefined,
  };
}

export function CameraOcrScanner({
  onOpenSession,
  showDevHint = false,
}: CameraOcrScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [vinInput, setVinInput] = useState("");
  const [plateInput, setPlateInput] = useState("");

  function stopCamera() {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  useEffect(() => {
    const videoEl = videoRef.current;
    return () => {
      if (videoEl) {
        videoEl.pause();
        videoEl.srcObject = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!cameraActive || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    if (video.srcObject !== streamRef.current) {
      video.muted = true;
      video.playsInline = true;
      video.srcObject = streamRef.current;
    }
    void video.play().catch(() => {});
  }, [cameraActive]);

  async function startCamera() {
    if (cameraStarting) return;
    if (streamRef.current) {
      stopCamera();
    }

    setError(null);
    setOcrStatus(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "Tarayıcı canlı kamera erişimini desteklemiyor. Fotoğraf yükleyerek OCR kullanabilirsiniz."
      );
      return;
    }

    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      const video = videoRef.current;
      if (video) {
        video.muted = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "true");
        video.setAttribute("webkit-playsinline", "true");
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          // Fallback handled by onLoadedMetadata + useEffect
        }
      }
    } catch {
      stopCamera();
      setError(
        "Kamera izni verilmedi veya HTTPS gerekiyor. Aşağıdan fotoğraf seçebilir veya kodu doğrulayabilirsiniz."
      );
    } finally {
      setCameraStarting(false);
    }
  }

  async function runClientOcr(source: HTMLCanvasElement | File) {
    setOcrBusy(true);
    setError(null);
    setOcrStatus("Cihaz içi OCR okunuyor (sunucuya fotoğraf gönderilmez)...");

    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      try {
        const result = await worker.recognize(source);
        const extracted = extractTrPlateAndVin(result.data.text);

        if (extracted.vin) setVinInput(normalizeVinInput(extracted.vin));
        if (extracted.plate) setPlateInput(sanitizePlateInput(extracted.plate));

        if (!extracted.vin && !extracted.plate) {
          setOcrStatus(
            "Metin net okunamadı. Kadrajı yaklaştırın veya aşağıdan hızlıca düzeltin."
          );
        } else {
          setOcrStatus("OCR okuma tamamlandı. Doğrulayıp iş emrini açabilirsiniz.");
        }
      } finally {
        await worker.terminate();
      }
    } catch {
      setError("OCR motoru başlatılamadı; manuel doğrulama alanını kullanabilirsiniz.");
    } finally {
      setOcrBusy(false);
    }
  }

  async function captureVideoFrame() {
    if (!videoRef.current) return;
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) {
      setOcrStatus(
        "Kamera görüntüsü henüz hazır değil, 1 saniye bekleyip tekrar dokunun."
      );
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopCamera();
    await runClientOcr(canvas);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await runClientOcr(file);
    e.target.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedVin = vinInput.trim();
    const trimmedPlate = plateInput.trim();

    if (trimmedVin && !isValidIsoVin(trimmedVin)) {
      setError(
        hasForbiddenVinChars(trimmedVin)
          ? "Şase No (VIN) içinde I, O ve Q harfleri kullanılamaz."
          : "Şase No (VIN) girildiyse tam 17 hane olmalıdır."
      );
      return;
    }
    if (trimmedPlate && !isValidTrPlate(trimmedPlate)) {
      setError("Plaka Türkiye formatına uygun olmalıdır (örn. 34ABC123).");
      return;
    }

    setSubmitting(true);
    try {
      const outcome = await onOpenSession({
        vin: trimmedVin || undefined,
        plate: trimmedPlate || undefined,
      });
      if (outcome === "opened" || outcome === "not_found") {
        // Zero-Knowledge: wipe raw plate & VIN from scanner immediately
        setVinInput("");
        setPlateInput("");
        setOcrStatus(null);
        stopCamera();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      id="arac-kabul"
      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-navy">
            Kamera / OCR ile Araç Kabul (İş Emri Aç)
          </h2>
          <p className="text-xs font-medium text-slate-muted">
            Fiziksel QR yok. Plaka veya şase serviste okutulur; oturum açıldığı an
            ham veri cihazdan silinir.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
          <ShieldCheck className="h-4 w-4 text-digital-green" />
          İstemci İçi OCR
        </span>
      </div>

      {/* Camera Viewfinder */}
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-navy">
        <div className={cameraActive ? "relative aspect-video w-full" : "hidden"}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={(e) => {
              void e.currentTarget.play().catch(() => {});
            }}
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="h-24 w-full max-w-sm rounded-xl border-2 border-amber-warn shadow-[0_0_0_9999px_rgba(16,26,43,0.45)]" />
          </div>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2 px-4">
            <button
              type="button"
              onClick={captureVideoFrame}
              disabled={ocrBusy}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white shadow"
            >
              <ScanLine className="h-4 w-4" />
              Kareyi Oku (OCR)
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white/90 px-4 text-sm font-bold text-navy"
            >
              <StopCircle className="h-4 w-4" />
              Kapat
            </button>
          </div>
        </div>

        {!cameraActive && (
          <div className="flex flex-col items-center justify-center gap-3 px-4 py-8 text-center text-white">
            <Camera className="h-8 w-8 text-electric" />
            <p className="max-w-md text-xs font-medium text-slate-300">
              Aracın plakasını veya ön cam / ruhsat şase alanını kameraya gösterin.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={startCamera}
                disabled={ocrBusy || cameraStarting}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white transition hover:bg-electric-dark disabled:opacity-60"
              >
                <Camera className="h-4 w-4" />
                {cameraStarting ? "Kamera Açılıyor..." : "Kamerayı Aç"}
              </button>

              <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-navy-light px-5 text-sm font-bold text-white transition hover:bg-white/15">
                <ImagePlus className="h-4 w-4" />
                Fotoğraftan Oku
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileSelect}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {ocrStatus && (
        <div className="mt-3 rounded-xl border border-electric/20 bg-electric/5 px-4 py-2.5 text-xs font-semibold text-navy">
          {ocrStatus}
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {/* Quick Verification / Manual Correction Form */}
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-navy">
                Şase No (17 Hane — Opsiyonel)
              </label>
              {vinInput.length > 0 && (
                <span
                  className={`text-[11px] font-bold ${
                    hasForbiddenVinChars(vinInput)
                      ? "text-[#EF4444]"
                      : isValidIsoVin(vinInput)
                        ? "text-digital-green"
                        : "text-amber-warn"
                  }`}
                >
                  {hasForbiddenVinChars(vinInput)
                    ? "I, O, Q yasak!"
                    : isValidIsoVin(vinInput)
                      ? "17 Hane ✓"
                      : `${vinInput.length}/17`}
                </span>
              )}
            </div>
            <input
              type="text"
              maxLength={17}
              value={vinInput}
              onChange={(e) => setVinInput(normalizeVinInput(e.target.value))}
              placeholder="WVWZZZ1KZAW123456"
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-navy focus:border-electric focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-navy">
                Plaka (Opsiyonel)
              </label>
              {plateInput.length > 0 && (
                <span
                  className={`text-[11px] font-bold ${
                    isValidTrPlate(plateInput)
                      ? "text-digital-green"
                      : "text-[#EF4444]"
                  }`}
                >
                  {isValidTrPlate(plateInput)
                    ? "Geçerli Plaka ✓"
                    : "Örn. 34SRQ2026"}
                </span>
              )}
            </div>
            <input
              type="text"
              maxLength={9}
              value={plateInput}
              onChange={(e) =>
                setPlateInput(sanitizePlateInput(e.target.value))
              }
              placeholder="34SRQ2026"
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-navy focus:border-electric focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || ocrBusy || (!vinInput.trim() && !plateInput.trim())}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy px-5 text-sm font-bold text-white transition hover:bg-navy-light disabled:opacity-50"
        >
          <ScanLine className="h-4 w-4" />
          {submitting
            ? "Geçici İş Emri Açılıyor..."
            : "Sıfır Bilgi İş Emri Oturumu Aç"}
        </button>

        {showDevHint && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-cloud px-3.5 py-2.5 text-xs">
            <span className="font-bold text-slate-muted">Pilot Test:</span>
            <button
              type="button"
              onClick={() => {
                setVinInput("WVWZZZ1KZAW123456");
                setPlateInput("34SRQ2026");
              }}
              className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-electric border border-slate-200"
            >
              Normal Okut (Golf)
            </button>
            <button
              type="button"
              onClick={() => {
                setVinInput("WVWZZZ1KZAW123456");
                setPlateInput("34NEW2027");
              }}
              className="rounded-lg bg-white px-2.5 py-1 font-mono font-bold text-amber-warn border border-slate-200"
            >
              Plaka Değişikliği Testi
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
