"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Barcode,
  Camera,
  Check,
  CheckCircle2,
  Flashlight,
  ImagePlus,
  Move,
  ScanLine,
  ShieldCheck,
  StopCircle,
  SunMoon,
  X,
  ZoomIn,
} from "lucide-react";
import {
  hasForbiddenVinChars,
  isValidIsoVin,
  isValidTrPlate,
  normalizeVinInput,
  sanitizePlateInput,
} from "@/lib/format-validation";
import {
  buildOptimizedOcrJpeg,
  buildPreprocessedOcrCanvases,
  computeObjectCoverCropBox,
  decodeVinFromBarcodeCanvas,
  extractBestVinAndPlate,
  type OcrSurfaceMode,
  passesIso3779CheckDigit,
  PLATE_SCAN_GUIDE_BOX,
  PLATE_TESSERACT_WHITELIST,
  type ScanGuideBox,
  type ScannerMode,
  VIN_SCAN_GUIDE_BOX,
  VIN_TESSERACT_WHITELIST,
} from "@/lib/vin-ocr-engine";

interface ExtendedTrackCapabilities extends MediaTrackCapabilities {
  torch?: boolean;
  zoom?: { min: number; max: number; step?: number };
}

interface ExtendedTrackConstraintSet extends MediaTrackConstraintSet {
  torch?: boolean;
  zoom?: number;
}

interface CameraOcrScannerProps {
  onOpenSession: (payload: {
    vin?: string;
    plate?: string;
  }) => Promise<"opened" | "not_found" | "error">;
  showDevHint?: boolean;
}

const CROP_PRESETS: Array<{ label: string; w: number; h: number }> = [
  { label: "Dar Satır", w: 0.86, h: 0.12 },
  { label: "Orta", w: 0.90, h: 0.18 },
  { label: "Geniş", w: 0.94, h: 0.26 },
];

const SURFACE_MODE_LABELS: Record<OcrSurfaceMode, string> = {
  auto: "Oto",
  windshield: "Ön Cam",
  paper: "Ruhsat",
};

const SURFACE_MODE_ORDER: OcrSurfaceMode[] = ["auto", "windshield", "paper"];

type TesseractWorkerLike = {
  setParameters: (params: Record<string, unknown>) => Promise<unknown>;
  recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<unknown>;
};

export function CameraOcrScanner({
  onOpenSession,
  showDevHint = false,
}: CameraOcrScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ocrWorkerRef = useRef<TesseractWorkerLike | null>(null);
  const liveOcrBusyRef = useRef(false);
  const voteMapRef = useRef<Map<string, number>>(new Map());
  const cameraActiveRef = useRef(false);
  const autoLockedRef = useRef(false);
  const ocrBusyRef = useRef(false);
  const autoCloseTimerRef = useRef<number | null>(null);

  const cropStageRef = useRef<HTMLDivElement | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startBoxX: number;
    startBoxY: number;
  } | null>(null);

  const [scanMode, setScanMode] = useState<ScannerMode>("vin");
  const [surfaceMode, setSurfaceMode] = useState<OcrSurfaceMode>("auto");
  const surfaceModeRef = useRef<OcrSurfaceMode>("auto");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [liveScanning, setLiveScanning] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number } | null>(
    null
  );
  const [zoom2x, setZoom2x] = useState(false);

  const [photoCropUrl, setPhotoCropUrl] = useState<string | null>(null);
  const [cropBox, setCropBox] = useState<ScanGuideBox>({
    x: 0.05,
    y: 0.41,
    w: 0.90,
    h: 0.18,
  });

  const [barcodeFlash, setBarcodeFlash] = useState(false);
  const [scanConfirmed, setScanConfirmed] = useState<{
    kind: "vin" | "plate";
    value: string;
    via: string;
  } | null>(null);
  const [cropPreviewUrl, setCropPreviewUrl] = useState<string | null>(null);
  const [ocrSourceNote, setOcrSourceNote] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [vinInput, setVinInput] = useState("");
  const [plateInput, setPlateInput] = useState("");

  useEffect(() => {
    surfaceModeRef.current = surfaceMode;
  }, [surfaceMode]);

  useEffect(() => {
    ocrBusyRef.current = ocrBusy;
  }, [ocrBusy]);

  const activeGuideBox =
    scanMode === "vin" ? VIN_SCAN_GUIDE_BOX : PLATE_SCAN_GUIDE_BOX;

  const clearPhotoCropper = useCallback(() => {
    setPhotoCropUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  const stopCamera = useCallback(() => {
    if (autoCloseTimerRef.current !== null) {
      window.clearTimeout(autoCloseTimerRef.current);
      autoCloseTimerRef.current = null;
    }
    cameraActiveRef.current = false;
    autoLockedRef.current = false;
    voteMapRef.current.clear();
    setLiveScanning(false);

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setTorchSupported(false);
    setTorchOn(false);
    setZoomRange(null);
    setZoom2x(false);
  }, []);

  const commitAutoDetected = useCallback(
    (payload: {
      kind: "vin" | "plate";
      value: string;
      via: string;
      previewUrl?: string | null;
      closeCamera?: boolean;
    }) => {
      if (payload.kind === "vin") {
        setVinInput(payload.value);
      } else {
        setPlateInput(payload.value);
      }
      setScanConfirmed({
        kind: payload.kind,
        value: payload.value,
        via: payload.via,
      });
      if (payload.previewUrl !== undefined) {
        setCropPreviewUrl(payload.previewUrl);
      }
      setBarcodeFlash(true);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate([50, 35, 70]);
      }
      setOcrStatus(
        payload.kind === "vin"
          ? `Şase okundu (${payload.via}) ✓ Alt alana aktarıldı, kontrol edip oturumu açabilirsiniz.`
          : `Plaka okundu (${payload.via}) ✓ Alt alana aktarıldı, kontrol edip oturumu açabilirsiniz.`
      );

      if (payload.closeCamera) {
        autoLockedRef.current = true;
        if (autoCloseTimerRef.current !== null) {
          window.clearTimeout(autoCloseTimerRef.current);
        }
        autoCloseTimerRef.current = window.setTimeout(() => {
          setBarcodeFlash(false);
          stopCamera();
        }, 350);
      } else {
        window.setTimeout(() => setBarcodeFlash(false), 350);
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    const videoEl = videoRef.current;
    return () => {
      if (autoCloseTimerRef.current !== null) {
        window.clearTimeout(autoCloseTimerRef.current);
      }
      cameraActiveRef.current = false;
      if (videoEl) {
        videoEl.pause();
        videoEl.srcObject = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (ocrWorkerRef.current) {
        const w = ocrWorkerRef.current;
        ocrWorkerRef.current = null;
        void w.terminate();
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (photoCropUrl) {
        URL.revokeObjectURL(photoCropUrl);
      }
    };
  }, [photoCropUrl]);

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

  // Live auto-capturing Barcode + Warm Tesseract OCR loop while camera is open
  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;
    let intervalId: number | null = null;
    voteMapRef.current.clear();
    autoLockedRef.current = false;

    const guideBox =
      scanMode === "vin" ? VIN_SCAN_GUIDE_BOX : PLATE_SCAN_GUIDE_BOX;

    async function bootLiveScanner() {
      // Prepare single warm Tesseract worker for the entire camera session
      if (!ocrWorkerRef.current) {
        try {
          const { createWorker } = await import("tesseract.js");
          const worker = (await createWorker("eng")) as unknown as TesseractWorkerLike;
          if (cancelled) {
            void worker.terminate();
            return;
          }
          ocrWorkerRef.current = worker;
        } catch {
          // Barcode scanner can still work even if Tesseract worker fails to load
        }
      }

      if (ocrWorkerRef.current && !cancelled) {
        try {
          const { PSM } = await import("tesseract.js");
          await ocrWorkerRef.current.setParameters({
            tessedit_char_whitelist:
              scanMode === "vin"
                ? VIN_TESSERACT_WHITELIST
                : PLATE_TESSERACT_WHITELIST,
            tessedit_pageseg_mode:
              scanMode === "vin" ? PSM.SINGLE_LINE : PSM.SPARSE_TEXT,
          });
        } catch {
          // Keep scanning
        }
      }

      if (cancelled || !cameraActiveRef.current) return;
      setLiveScanning(true);

      intervalId = window.setInterval(async () => {
        if (
          cancelled ||
          autoLockedRef.current ||
          !cameraActiveRef.current ||
          ocrBusyRef.current ||
          liveOcrBusyRef.current ||
          !videoRef.current
        ) {
          return;
        }

        const video = videoRef.current;
        if (!video.videoWidth || !video.videoHeight) return;

        liveOcrBusyRef.current = true;
        try {
          const actualCrop = computeObjectCoverCropBox(video, guideBox);
          const {
            adaptiveCanvas,
            invertedAdaptiveCanvas,
            contrastCanvas,
            invertedContrastCanvas,
            detectedDarkBackground,
            previewDataUrl,
          } = buildPreprocessedOcrCanvases(video, actualCrop);

          if (cancelled || autoLockedRef.current || !cameraActiveRef.current) {
            return;
          }

          // 1. Fast barcode check in VIN mode (tries both normal and inverted strips)
          if (scanMode === "vin") {
            const barcodeHit =
              (await decodeVinFromBarcodeCanvas(contrastCanvas)) ??
              (await decodeVinFromBarcodeCanvas(invertedContrastCanvas));
            if (barcodeHit?.vin && !cancelled && !autoLockedRef.current) {
              commitAutoDetected({
                kind: "vin",
                value: barcodeHit.vin,
                via: `Barkod ${barcodeHit.format}`,
                previewUrl: previewDataUrl,
                closeCamera: true,
              });
              return;
            }
          }

          // 2. Warm Tesseract OCR on the ROI strip
          const worker = ocrWorkerRef.current;
          if (!worker || cancelled || autoLockedRef.current) return;

          const modeSetting = surfaceModeRef.current;
          const preferInverted =
            modeSetting === "windshield" ||
            (modeSetting === "auto" && detectedDarkBackground);

          const primaryCanvas = preferInverted
            ? invertedAdaptiveCanvas
            : adaptiveCanvas;
          const fallbackCanvas = preferInverted
            ? invertedContrastCanvas
            : contrastCanvas;

          const pass1 = await worker.recognize(primaryCanvas);
          if (cancelled || autoLockedRef.current || !cameraActiveRef.current) {
            return;
          }

          let extracted = extractBestVinAndPlate(pass1.data.text, scanMode);

          if (
            (scanMode === "vin" && !extracted.vin) ||
            (scanMode === "plate" && !extracted.plate)
          ) {
            const pass2 = await worker.recognize(fallbackCanvas);
            if (cancelled || autoLockedRef.current || !cameraActiveRef.current) {
              return;
            }
            extracted = extractBestVinAndPlate(
              `${pass1.data.text}\n${pass2.data.text}`,
              scanMode
            );
          }

          const surfaceLabel = preferInverted ? "Ön Cam Modu" : "Ruhsat Modu";

          if (scanMode === "vin" && extracted.vin) {
            const vin = extracted.vin;
            const isoValid = passesIso3779CheckDigit(vin);
            const nextVotes = (voteMapRef.current.get(vin) ?? 0) + 1;
            voteMapRef.current.set(vin, nextVotes);

            if (isoValid || nextVotes >= 2) {
              commitAutoDetected({
                kind: "vin",
                value: vin,
                via: isoValid ? `ISO Doğrulamalı • ${surfaceLabel}` : `2 Kare Onaylı • ${surfaceLabel}`,
                previewUrl: previewDataUrl,
                closeCamera: true,
              });
            } else {
              setOcrStatus(
                `Aday şase yakalandı, doğrulanıyor (1/2)... Lütfen telefonu sabit tutun.`
              );
            }
          } else if (scanMode === "plate" && extracted.plate) {
            const plate = extracted.plate;
            const nextVotes = (voteMapRef.current.get(plate) ?? 0) + 1;
            voteMapRef.current.set(plate, nextVotes);

            if (nextVotes >= 2) {
              commitAutoDetected({
                kind: "plate",
                value: plate,
                via: "2 Kare Onaylı",
                previewUrl: previewDataUrl,
                closeCamera: true,
              });
            } else {
              setOcrStatus(
                `Plaka yakalandı (${plate}), doğrulanıyor (1/2)...`
              );
            }
          }
        } catch {
          // Ignore single frame errors during live scan
        } finally {
          liveOcrBusyRef.current = false;
        }
      }, 550);
    }

    void bootLiveScanner();

    return () => {
      cancelled = true;
      setLiveScanning(false);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      if (ocrWorkerRef.current) {
        const w = ocrWorkerRef.current;
        ocrWorkerRef.current = null;
        void w.terminate();
      }
    };
  }, [cameraActive, scanMode, commitAutoDetected]);

  function cycleSurfaceMode() {
    setSurfaceMode((prev) => {
      const idx = SURFACE_MODE_ORDER.indexOf(prev);
      return SURFACE_MODE_ORDER[(idx + 1) % SURFACE_MODE_ORDER.length];
    });
  }

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as ExtendedTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // Ignore if unsupported runtime torch
    }
  }

  async function toggleZoom() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !zoomRange) return;
    const next = !zoom2x;
    const targetZoom = next
      ? Math.min(zoomRange.max, Math.max(zoomRange.min, 2))
      : zoomRange.min;
    try {
      await track.applyConstraints({
        advanced: [{ zoom: targetZoom } as ExtendedTrackConstraintSet],
      });
      setZoom2x(next);
    } catch {
      // Ignore if unsupported runtime zoom
    }
  }

  async function startCamera() {
    if (cameraStarting) return;
    clearPhotoCropper();
    if (streamRef.current) {
      stopCamera();
    }

    setError(null);
    setOcrStatus(null);
    setOcrSourceNote(null);
    setScanConfirmed(null);
    setCropPreviewUrl(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "Tarayıcı canlı kamera erişimini desteklemiyor (HTTPS gerekir). Ruhsattan fotoğraf seçerek okuyabilirsiniz."
      );
      return;
    }

    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      cameraActiveRef.current = true;
      setCameraActive(true);

      const track = stream.getVideoTracks()[0];
      if (track && typeof track.getCapabilities === "function") {
        const caps = track.getCapabilities() as ExtendedTrackCapabilities;
        setTorchSupported(Boolean(caps.torch));
        if (caps.zoom && caps.zoom.max > caps.zoom.min) {
          setZoomRange({ min: caps.zoom.min, max: caps.zoom.max });
        }
      }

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
          // Handled by onLoadedMetadata + useEffect
        }
      }
    } catch {
      stopCamera();
      setError(
        "Kamera izni verilmedi veya HTTPS gerekiyor. Ruhsattan fotoğraf çekebilir ya da şase/plakayı manuel yazabilirsiniz."
      );
    } finally {
      setCameraStarting(false);
    }
  }

  async function tryCloudOcr(
    source: HTMLCanvasElement | HTMLImageElement,
    cropRegion: ScanGuideBox | null
  ): Promise<{
    hit: { value: string; via: string; sourceNote: string } | null;
    fallbackReason: string | null;
  }> {
    const optimized = buildOptimizedOcrJpeg(source, cropRegion, 1280, 0.82);
    if (!optimized) {
      return { hit: null, fallbackReason: "Görsel Hazırlanamadı" };
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10_000);
    let responseStatus: number | null = null;
    try {
      const res = await fetch("/api/ocr/nvidia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: scanMode,
          imageBase64: optimized.base64,
        }),
        signal: controller.signal,
      });
      responseStatus = res.status;

      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        value?: string;
        source?: string;
        reasonCode?: string;
        error?: string;
      } | null;

      if (res.ok && json?.success && json.value) {
        const cleanedValue =
          scanMode === "vin"
            ? normalizeVinInput(json.value)
            : sanitizePlateInput(json.value);

        if (cleanedValue) {
          const label = json.source === "gemini" ? "Gemini AI" : "NVIDIA AI";
          return {
            hit: {
              value: cleanedValue,
              via: label,
              sourceNote: `Kaynak: ${label}`,
            },
            fallbackReason: null,
          };
        }
      }

      const reason =
        json?.reasonCode || `Bulut OCR HTTP ${res.status}`;
      console.warn("[SERVIQ OCR Fallback]", {
        mode: scanMode,
        reason,
        status: res.status,
        error: json?.error,
      });
      return { hit: null, fallbackReason: reason };
    } catch (err) {
      const isTimeout =
        err instanceof Error &&
        (err.name === "AbortError" || err.name === "TimeoutError");
      const reason = isTimeout
        ? "Bulut OCR Timeout (10sn)"
        : "Bulut OCR Bağlantı Hatası";
      console.warn("[SERVIQ OCR Fallback]", {
        mode: scanMode,
        reason,
        status: responseStatus,
        error: err instanceof Error ? err.message : String(err),
      });
      return { hit: null, fallbackReason: reason };
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  async function runSmartScan(
    source: HTMLCanvasElement | HTMLImageElement,
    cropRegion: ScanGuideBox | null,
    captureSource: "photo" | "camera" = "photo"
  ) {
    setOcrBusy(true);
    setError(null);
    setScanConfirmed(null);
    setOcrSourceNote(null);
    setOcrStatus(
      scanMode === "vin"
        ? "Yüksek doğruluklu OCR (NVIDIA / Gemini AI) çalışıyor..."
        : "Plaka yüksek doğruluklu OCR (NVIDIA / Gemini AI) ile okunuyor..."
    );

    try {
      // Preprocess strictly the chosen region for preview, barcode check & Tesseract fallback
      const {
        adaptiveCanvas,
        invertedAdaptiveCanvas,
        contrastCanvas,
        invertedContrastCanvas,
        detectedDarkBackground,
        previewDataUrl,
      } = buildPreprocessedOcrCanvases(source, cropRegion);

      if (previewDataUrl) {
        setCropPreviewUrl(previewDataUrl);
      }

      // Fast barcode attempt on both normal and inverted high-contrast strips in VIN mode
      if (scanMode === "vin") {
        const barcodeHit =
          (await decodeVinFromBarcodeCanvas(contrastCanvas)) ??
          (await decodeVinFromBarcodeCanvas(invertedContrastCanvas));
        if (barcodeHit?.vin) {
          clearPhotoCropper();
          setOcrSourceNote(`Kaynak: Barkod (${barcodeHit.format})`);
          commitAutoDetected({
            kind: "vin",
            value: barcodeHit.vin,
            via: `Barkod ${barcodeHit.format}`,
            previewUrl: previewDataUrl,
            closeCamera: false,
          });
          return;
        }
      }

      // Primary: Server-side NVIDIA NIM -> Gemini Flash Vision (auto-fallback to Tesseract)
      const cloud = await tryCloudOcr(source, cropRegion);
      if (cloud.hit) {
        clearPhotoCropper();
        setOcrSourceNote(cloud.hit.sourceNote);
        commitAutoDetected({
          kind: scanMode,
          value: cloud.hit.value,
          via: cloud.hit.via,
          previewUrl: previewDataUrl,
          closeCamera: false,
        });
        return;
      }

      const fallbackBadge = cloud.fallbackReason
        ? `Kaynak: Tesseract • Neden: ${cloud.fallbackReason}`
        : "Kaynak: Tesseract";
      setOcrSourceNote(fallbackBadge);
      setOcrStatus(`${fallbackBadge} — cihaz içi okuma çalışıyor...`);

      const { createWorker, PSM } = await import("tesseract.js");
      const worker = await createWorker("eng");
      try {
        await worker.setParameters({
          tessedit_char_whitelist:
            scanMode === "vin"
              ? VIN_TESSERACT_WHITELIST
              : PLATE_TESSERACT_WHITELIST,
          tessedit_pageseg_mode:
            scanMode === "vin" ? PSM.SINGLE_LINE : PSM.SPARSE_TEXT,
        });

        const isPhotoMode = captureSource === "photo";
        // For uploaded/registration photos (light background, dark ink), keep invert OFF unless user explicitly selects "Ön Cam"
        const preferInverted = isPhotoMode
          ? surfaceMode === "windshield"
          : surfaceMode === "windshield" ||
            (surfaceMode === "auto" && detectedDarkBackground);

        // Pass 1: Contrast-enhanced grayscale first (avoids harsh 1-bit distortion on paper & glare)
        const primaryCanvas = preferInverted
          ? invertedContrastCanvas
          : contrastCanvas;
        // Pass 2: Local adaptive threshold (shadow removal)
        const secondaryCanvas = preferInverted
          ? invertedAdaptiveCanvas
          : adaptiveCanvas;

        const pass1 = await worker.recognize(primaryCanvas);
        let bestResult = extractBestVinAndPlate(pass1.data.text, scanMode);

        const needsPass2 =
          scanMode === "vin"
            ? !bestResult.vin || !passesIso3779CheckDigit(bestResult.vin)
            : !bestResult.plate;

        if (needsPass2) {
          const pass2 = await worker.recognize(secondaryCanvas);
          const candidate2 = extractBestVinAndPlate(pass2.data.text, scanMode);
          if (scanMode === "vin") {
            if (
              candidate2.vin &&
              (!bestResult.vin || candidate2.vinScore > bestResult.vinScore)
            ) {
              bestResult = candidate2;
            }
          } else if (!bestResult.plate && candidate2.plate) {
            bestResult = candidate2;
          }
        }

        // Never run invert on light-paper photo flow; only allow opposite polarity on live camera auto mode
        if (
          !isPhotoMode &&
          surfaceMode === "auto" &&
          ((scanMode === "vin" && !bestResult.vin) ||
            (scanMode === "plate" && !bestResult.plate))
        ) {
          const oppositeCanvas = preferInverted
            ? contrastCanvas
            : invertedContrastCanvas;
          const pass3 = await worker.recognize(oppositeCanvas);
          const candidate3 = extractBestVinAndPlate(pass3.data.text, scanMode);
          if (scanMode === "vin") {
            if (
              candidate3.vin &&
              (!bestResult.vin || candidate3.vinScore > bestResult.vinScore)
            ) {
              bestResult = candidate3;
            }
          } else if (!bestResult.plate && candidate3.plate) {
            bestResult = candidate3;
          }
        }

        const tesseractVia = preferInverted
          ? "Tesseract • Ön Cam"
          : "Tesseract • Kontrast";

        if (bestResult.vin) {
          clearPhotoCropper();
          commitAutoDetected({
            kind: "vin",
            value: bestResult.vin,
            via: tesseractVia,
            previewUrl: previewDataUrl,
            closeCamera: false,
          });
        } else if (bestResult.plate) {
          clearPhotoCropper();
          commitAutoDetected({
            kind: "plate",
            value: bestResult.plate,
            via: tesseractVia,
            previewUrl: previewDataUrl,
            closeCamera: false,
          });
        } else {
          setOcrStatus(
            scanMode === "vin"
              ? `${fallbackBadge} — Şase net okunamadı. Işığı düzeltip şase satırını dar seçerek tekrar deneyin.`
              : `${fallbackBadge} — Plaka net okunamadı. Geniş çerçeveye ortalayıp tekrar deneyin.`
          );
        }
      } finally {
        await worker.terminate();
      }
    } catch {
      setError(
        "OCR motoru başlatılamadı; şase veya plakayı aşağıdan elle girebilirsiniz."
      );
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

    const actualCrop = computeObjectCoverCropBox(video, activeGuideBox);
    const rawCanvas = document.createElement("canvas");
    rawCanvas.width = video.videoWidth;
    rawCanvas.height = video.videoHeight;
    const ctx = rawCanvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, rawCanvas.width, rawCanvas.height);
    stopCamera();
    await runSmartScan(rawCanvas, actualCrop, "camera");
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    stopCamera();
    setError(null);
    setCropPreviewUrl(null);

    const objectUrl = URL.createObjectURL(file);

    if (scanMode === "vin") {
      // Open interactive registration touch-cropper so user isolates ONLY the VIN line
      clearPhotoCropper();
      setPhotoCropUrl(objectUrl);
      setCropBox({ x: 0.05, y: 0.41, w: 0.90, h: 0.18 });
      setOcrStatus(
        "Ruhsat açıldı: Şase kutusunu yalnızca şase numarasının üzerine sürükleyip \"Sadece Seçili Alanı Oku\"ya dokunun."
      );
      return;
    }

    // Plate mode: read directly from uploaded photo
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Görsel yüklenemedi."));
        el.src = objectUrl;
      });
      await runSmartScan(img, null, "photo");
    } catch {
      setError("Seçilen fotoğraf açılamadı.");
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  async function handleReadCroppedRegion() {
    if (!cropImgRef.current) return;
    await runSmartScan(cropImgRef.current, cropBox, "photo");
  }

  // Interactive Touch/Mouse Cropper Handlers
  function handleStagePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const stage = cropStageRef.current;
    if (!stage) return;
    e.preventDefault();
    const rect = stage.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    const insideBox =
      relX >= cropBox.x &&
      relX <= cropBox.x + cropBox.w &&
      relY >= cropBox.y &&
      relY <= cropBox.y + cropBox.h;

    let nextX = cropBox.x;
    let nextY = cropBox.y;

    if (!insideBox) {
      // Tapping outside immediately centers the box onto the tap position
      nextX = Math.max(0, Math.min(1 - cropBox.w, relX - cropBox.w / 2));
      nextY = Math.max(0, Math.min(1 - cropBox.h, relY - cropBox.h / 2));
      setCropBox((prev) => ({ ...prev, x: nextX, y: nextY }));
    }

    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startBoxX: nextX,
      startBoxY: nextY,
    };
    stage.setPointerCapture(e.pointerId);
  }

  function handleStagePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    const stage = cropStageRef.current;
    if (!drag || !stage || drag.pointerId !== e.pointerId) return;

    const rect = stage.getBoundingClientRect();
    const dx = (e.clientX - drag.startClientX) / rect.width;
    const dy = (e.clientY - drag.startClientY) / rect.height;

    setCropBox((prev) => ({
      ...prev,
      x: Math.max(0, Math.min(1 - prev.w, drag.startBoxX + dx)),
      y: Math.max(0, Math.min(1 - prev.h, drag.startBoxY + dy)),
    }));
  }

  function handleStagePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      dragStateRef.current = null;
      cropStageRef.current?.releasePointerCapture(e.pointerId);
    }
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
        // Zero-Knowledge wipe
        setVinInput("");
        setPlateInput("");
        setScanConfirmed(null);
        setCropPreviewUrl(null);
        clearPhotoCropper();
        setOcrSourceNote(null);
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
            Kamera / Ruhsat / Barkod ile Araç Kabul
          </h2>
          <p className="text-xs font-medium text-slate-muted">
            Tek satır şase şeridiyle veya ruhsat fotoğrafından sadece şase
            alanını seçerek okuyun; oturum açılınca ham veri silinir.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
          <ShieldCheck className="h-4 w-4 text-digital-green" />
          Plaka ve Şase Gizli • Hibrit OCR
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-cloud p-1.5">
        <button
          type="button"
          onClick={() => {
            setScanMode("vin");
            clearPhotoCropper();
          }}
          className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
            scanMode === "vin"
              ? "bg-navy text-white shadow-xs"
              : "text-slate-muted hover:text-navy"
          }`}
        >
          <Barcode className="h-4 w-4" />
          Şase No (VIN)
        </button>
        <button
          type="button"
          onClick={() => {
            setScanMode("plate");
            clearPhotoCropper();
          }}
          className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
            scanMode === "plate"
              ? "bg-electric text-white shadow-xs"
              : "text-slate-muted hover:text-navy"
          }`}
        >
          <ScanLine className="h-4 w-4" />
          Plaka Okut
        </button>
      </div>

      {/* Interactive Registration Photo Cropper (Ruhsat Alan Seçici) */}
      {photoCropUrl ? (
        <div className="mt-3 space-y-3 rounded-2xl border-2 border-electric bg-navy/5 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-navy">
              <Move className="h-4 w-4 text-electric" />
              Sarı kutuyu parmağınızla sadece şase satırının üzerine getirin
            </span>
            <div className="flex items-center gap-1">
              {CROP_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setCropBox((prev) => ({
                      x: Math.max(0, Math.min(1 - preset.w, prev.x)),
                      y: Math.max(0, Math.min(1 - preset.h, prev.y)),
                      w: preset.w,
                      h: preset.h,
                    }))
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                    Math.abs(cropBox.h - preset.h) < 0.02
                      ? "bg-electric text-white"
                      : "border border-slate-200 bg-white text-navy"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={cropStageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            className="relative touch-none select-none overflow-hidden rounded-xl border border-slate-300 bg-navy"
          >
            <img
              ref={cropImgRef}
              src={photoCropUrl}
              alt="Ruhsat fotoğrafı"
              draggable={false}
              className="block max-h-[380px] w-full object-contain"
            />
            <div
              style={{
                left: `${cropBox.x * 100}%`,
                top: `${cropBox.y * 100}%`,
                width: `${cropBox.w * 100}%`,
                height: `${cropBox.h * 100}%`,
              }}
              className="pointer-events-none absolute rounded-xl border-2 border-amber-warn bg-amber-warn/10 shadow-[0_0_0_9999px_rgba(16,26,43,0.52)]"
            >
              <span className="absolute -top-5 left-2 rounded bg-amber-warn px-2 py-0.5 text-[10px] font-extrabold text-white">
                Şase Satırı
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={ocrBusy}
              onClick={handleReadCroppedRegion}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-electric px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-electric-dark disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {ocrBusy ? "Şase Okunuyor..." : "Sadece Seçili Alanı Oku"}
            </button>

            <button
              type="button"
              onClick={() => {
                clearPhotoCropper();
                setOcrStatus(null);
              }}
              className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-navy"
            >
              <X className="h-4 w-4" />
              Vazgeç
            </button>
          </div>
        </div>
      ) : (
        /* Camera Viewfinder with Single-Line Strip Guide */
        <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-navy">
          <div
            className={
              cameraActive
                ? "relative aspect-[4/3] min-h-[270px] w-full sm:aspect-video"
                : "hidden"
            }
          >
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

            {/* Top Workshop Controls */}
            <div className="absolute inset-x-3 top-2.5 flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/85 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">
                <span
                  className={`h-2 w-2 rounded-full ${
                    liveScanning
                      ? "animate-pulse bg-digital-green"
                      : "bg-amber-warn"
                  }`}
                />
                {scanMode === "vin"
                  ? liveScanning
                    ? "Otomatik Şase Taranıyor..."
                    : "Hazırlanıyor..."
                  : liveScanning
                    ? "Otomatik Plaka Taranıyor..."
                    : "Hazırlanıyor..."}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={cycleSurfaceMode}
                  title="Yüzey modu: Oto / Ön Cam / Ruhsat"
                  className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-extrabold backdrop-blur transition ${
                    surfaceMode === "windshield"
                      ? "bg-electric text-white"
                      : surfaceMode === "paper"
                        ? "bg-white text-navy"
                        : "bg-navy/85 text-white hover:bg-navy"
                  }`}
                >
                  <SunMoon className="h-4 w-4" />
                  {SURFACE_MODE_LABELS[surfaceMode]}
                </button>
                {torchSupported && (
                  <button
                    type="button"
                    onClick={toggleTorch}
                    className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-extrabold backdrop-blur transition ${
                      torchOn
                        ? "bg-amber-warn text-white"
                        : "bg-navy/85 text-white hover:bg-navy"
                    }`}
                  >
                    <Flashlight className="h-4 w-4" />
                    Fener
                  </button>
                )}
                {zoomRange && (
                  <button
                    type="button"
                    onClick={toggleZoom}
                    className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-2.5 text-xs font-extrabold backdrop-blur transition ${
                      zoom2x
                        ? "bg-electric text-white"
                        : "bg-navy/85 text-white hover:bg-navy"
                    }`}
                  >
                    <ZoomIn className="h-4 w-4" />
                    {zoom2x ? "2x" : "1x"}
                  </button>
                )}
              </div>
            </div>

            {/* Single-Line Strip Guide Overlay */}
            <div className="pointer-events-none absolute inset-0">
              <div
                style={{
                  left: `${activeGuideBox.x * 100}%`,
                  top: `${activeGuideBox.y * 100}%`,
                  width: `${activeGuideBox.w * 100}%`,
                  height: `${activeGuideBox.h * 100}%`,
                }}
                className={`absolute rounded-xl border-2 transition-colors ${
                  barcodeFlash
                    ? "border-digital-green bg-digital-green/20"
                    : "border-amber-warn/95"
                } shadow-[0_0_0_9999px_rgba(16,26,43,0.48)]`}
              >
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-navy/90 px-3 py-0.5 text-[10px] font-extrabold text-white">
                  {scanMode === "vin"
                    ? "17 haneli şaseyi şeride hizalayın — görünce otomatik okur"
                    : "Plakayı kutuya ortalayın — görünce otomatik okur"}
                </span>
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-2 px-4">
              <button
                type="button"
                onClick={captureVideoFrame}
                disabled={ocrBusy}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-electric px-5 text-sm font-bold text-white shadow"
              >
                <ScanLine className="h-4 w-4" />
                {ocrBusy ? "Okunuyor..." : "Kareyi Oku (OCR)"}
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white/95 px-4 text-sm font-bold text-navy"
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
                {scanMode === "vin"
                  ? "Canlı kamerada şeride hizalayın veya \"Ruhsat / Fotoğraftan Seç\" ile çekip sadece şase satırını işaretleyin."
                  : "Aracın plakasını kameraya gösterin veya fotoğraftan okutun."}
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
                  {scanMode === "vin"
                    ? "Ruhsat / Fotoğraftan Seç"
                    : "Fotoğraftan Oku"}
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
      )}

      {/* Temporary Crop Strip Preview */}
      {cropPreviewUrl && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-cloud p-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src={cropPreviewUrl}
              alt="Okunan şase şeridi"
              className="h-12 w-32 shrink-0 rounded-lg border border-slate-200 bg-white object-contain"
            />
            <p className="min-w-0 break-words text-[11px] font-semibold text-slate-muted">
              {ocrSourceNote ?? "Yalnızca bu satır okundu."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCropPreviewUrl(null)}
            className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-muted hover:text-navy"
          >
            Gizle
          </button>
        </div>
      )}

      {scanConfirmed && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-digital-green bg-digital-green/10 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-digital-green" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-navy">
                {scanConfirmed.kind === "vin"
                  ? "Şase Okundu ✓"
                  : "Plaka Okundu ✓"}{" "}
                <span className="font-normal text-slate-muted">
                  ({scanConfirmed.via})
                </span>
              </p>
              <p className="truncate font-mono text-sm font-extrabold tracking-wide text-navy">
                {scanConfirmed.value}
              </p>
              {ocrSourceNote && (
                <p className="mt-0.5 break-words text-[11px] font-semibold text-slate-muted">
                  {ocrSourceNote}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setScanConfirmed(null)}
            aria-label="Kapat"
            className="shrink-0 rounded-lg p-1 text-slate-muted hover:bg-white hover:text-navy"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {ocrStatus && !scanConfirmed && (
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
              placeholder="17 haneli şase numarası"
              className="mt-1.5 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-bold text-navy focus:border-electric focus:outline-none"
            />
            {vinInput.length > 0 && vinInput.length !== 17 && (
              <div
                role="status"
                className="mt-1.5 flex items-start gap-2 rounded-xl border border-amber-warn/50 bg-amber-warn/10 px-3 py-2 text-xs font-bold text-navy"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-warn" />
                <span>
                  Uyarı: Şase numarası (VIN) 17 karakter olmalıdır (şu an{" "}
                  {vinInput.length} karakter). Kaydetmeden önce kontrol edip
                  düzeltin.
                </span>
              </div>
            )}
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
          disabled={
            submitting || ocrBusy || (!vinInput.trim() && !plateInput.trim())
          }
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy px-5 text-sm font-bold text-white transition hover:bg-navy-light disabled:opacity-50"
        >
          <ScanLine className="h-4 w-4" />
          {submitting
            ? "Geçici İş Emri Açılıyor..."
            : "Gizli İş Emri Oturumu Aç"}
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
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono font-bold text-electric"
            >
              Normal Okut (Golf)
            </button>
            <button
              type="button"
              onClick={() => {
                setVinInput("WVWZZZ1KZAW123456");
                setPlateInput("34NEW2027");
              }}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono font-bold text-amber-warn"
            >
              Plaka Değişikliği Testi
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
