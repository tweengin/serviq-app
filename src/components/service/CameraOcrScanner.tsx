"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Barcode,
  Camera,
  Check,
  Flashlight,
  ImagePlus,
  Move,
  ScanLine,
  ShieldCheck,
  StopCircle,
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
  buildPreprocessedOcrCanvases,
  decodeVinFromBarcodeCanvas,
  extractBestVinAndPlate,
  PLATE_SCAN_GUIDE_BOX,
  type ScanGuideBox,
  type ScannerMode,
  VIN_SCAN_GUIDE_BOX,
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

export function CameraOcrScanner({
  onOpenSession,
  showDevHint = false,
}: CameraOcrScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const barcodeBusyRef = useRef(false);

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
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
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
  const [cropPreviewUrl, setCropPreviewUrl] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [vinInput, setVinInput] = useState("");
  const [plateInput, setPlateInput] = useState("");

  const activeGuideBox =
    scanMode === "vin" ? VIN_SCAN_GUIDE_BOX : PLATE_SCAN_GUIDE_BOX;

  const clearPhotoCropper = useCallback(() => {
    setPhotoCropUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  const stopCamera = useCallback(() => {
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

  // Live barcode scanner loop while camera is open in VIN mode
  useEffect(() => {
    if (!cameraActive || scanMode !== "vin" || ocrBusy) return;

    const timer = window.setInterval(async () => {
      if (barcodeBusyRef.current || !videoRef.current) return;
      const video = videoRef.current;
      if (!video.videoWidth || !video.videoHeight) return;

      barcodeBusyRef.current = true;
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        const sx = Math.round(vw * VIN_SCAN_GUIDE_BOX.x);
        const sy = Math.round(vh * VIN_SCAN_GUIDE_BOX.y);
        const sw = Math.max(120, Math.round(vw * VIN_SCAN_GUIDE_BOX.w));
        const sh = Math.max(60, Math.round(vh * VIN_SCAN_GUIDE_BOX.h));

        const canvas = document.createElement("canvas");
        canvas.width = Math.min(1000, sw);
        canvas.height = Math.max(80, Math.round((sh / sw) * canvas.width));
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        const hit = await decodeVinFromBarcodeCanvas(canvas);
        if (hit?.vin) {
          setBarcodeFlash(true);
          if (typeof navigator.vibrate === "function") {
            navigator.vibrate(70);
          }
          setVinInput(hit.vin);
          setCropPreviewUrl(null);
          setOcrStatus(
            `Barkoddan (${hit.format}) şase anında okundu ✓ Doğrulayıp iş emrini açabilirsiniz.`
          );
          setTimeout(() => {
            setBarcodeFlash(false);
            stopCamera();
          }, 220);
        }
      } finally {
        barcodeBusyRef.current = false;
      }
    }, 400);

    return () => window.clearInterval(timer);
  }, [cameraActive, scanMode, ocrBusy, stopCamera]);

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

  async function runSmartScan(
    source: HTMLCanvasElement | HTMLImageElement,
    cropRegion: ScanGuideBox | null
  ) {
    setOcrBusy(true);
    setError(null);
    setOcrStatus(
      scanMode === "vin"
        ? "Gölge giderici ve tek satır akıllı şase OCR çalışıyor..."
        : "Plaka OCR okunuyor (cihaz içi)..."
    );

    try {
      // Preprocess strictly the chosen region using Bradley-Roth adaptive thresholding
      const { adaptiveCanvas, contrastCanvas, previewDataUrl } =
        buildPreprocessedOcrCanvases(source, cropRegion);

      if (previewDataUrl) {
        setCropPreviewUrl(previewDataUrl);
      }

      // Fast barcode attempt on the high-contrast strip in VIN mode
      if (scanMode === "vin") {
        const barcodeHit = await decodeVinFromBarcodeCanvas(contrastCanvas);
        if (barcodeHit?.vin) {
          setVinInput(barcodeHit.vin);
          setOcrStatus(
            `Barkoddan (${barcodeHit.format}) şase okundu ✓ Doğrulayıp iş emrini açabilirsiniz.`
          );
          return;
        }
      }

      const { createWorker, PSM } = await import("tesseract.js");
      const worker = await createWorker("eng");
      try {
        await worker.setParameters({
          tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789()./:- ",
          tessedit_pageseg_mode:
            scanMode === "vin" ? PSM.SINGLE_LINE : PSM.SPARSE_TEXT,
        });

        const pass1 = await worker.recognize(adaptiveCanvas);
        let extracted = extractBestVinAndPlate(pass1.data.text, scanMode);

        // Pass 2 fallback with grayscale stretched canvas & block segmentation
        if (
          (scanMode === "vin" && !extracted.vin) ||
          (scanMode === "plate" && !extracted.plate)
        ) {
          await worker.setParameters({
            tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789()./:- ",
            tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
          });
          const pass2 = await worker.recognize(contrastCanvas);
          extracted = extractBestVinAndPlate(
            `${pass1.data.text}\n${pass2.data.text}`,
            scanMode
          );
        }

        if (extracted.vin) {
          setVinInput(extracted.vin);
          clearPhotoCropper();
          setOcrStatus(
            "Şase doğrulandı ✓ Kontrol edip iş emrini açabilirsiniz."
          );
        } else if (extracted.plate) {
          setPlateInput(extracted.plate);
          clearPhotoCropper();
          setOcrStatus(
            "Plaka okundu ✓ Kontrol edip iş emrini açabilirsiniz."
          );
        } else {
          setOcrStatus(
            scanMode === "vin"
              ? "Şase net okunamadı. Kutuyu yalnızca 17 haneli şase satırının üstüne kaydırıp tekrar deneyin veya elle yazın."
              : "Plaka net okunamadı. Geniş çerçeveye ortalayıp tekrar deneyin."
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

    const rawCanvas = document.createElement("canvas");
    rawCanvas.width = video.videoWidth;
    rawCanvas.height = video.videoHeight;
    const ctx = rawCanvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, rawCanvas.width, rawCanvas.height);
    stopCamera();
    await runSmartScan(rawCanvas, activeGuideBox);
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
      await runSmartScan(img, null);
    } catch {
      setError("Seçilen fotoğraf açılamadı.");
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  async function handleReadCroppedRegion() {
    if (!cropImgRef.current) return;
    await runSmartScan(cropImgRef.current, cropBox);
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
        setCropPreviewUrl(null);
        clearPhotoCropper();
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
          Sıfır Bilgi • Cihaz İçi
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
            <div className="absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/85 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">
                <span className="h-2 w-2 animate-pulse rounded-full bg-digital-green" />
                {scanMode === "vin"
                  ? "Tek Satır Şase Şeridi"
                  : "Geniş Plaka Çerçevesi"}
              </span>

              <div className="flex items-center gap-1.5">
                {torchSupported && (
                  <button
                    type="button"
                    onClick={toggleTorch}
                    className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-3 text-xs font-extrabold backdrop-blur transition ${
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
                    className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-3 text-xs font-extrabold backdrop-blur transition ${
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
                    ? "border-digital-green bg-digital-green/15"
                    : "border-amber-warn/95"
                } shadow-[0_0_0_9999px_rgba(16,26,43,0.48)]`}
              >
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-navy/90 px-3 py-0.5 text-[10px] font-extrabold text-white">
                  {scanMode === "vin"
                    ? "Yalnızca 17 haneli şase satırını içine alın"
                    : "Plakayı kutuya ortalayın"}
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
            <p className="text-[11px] font-semibold text-slate-muted">
              Yalnızca bu satır gölge gidericiyle cihaz içinde okundu.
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
              placeholder="17 haneli şase numarası"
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
          disabled={
            submitting || ocrBusy || (!vinInput.trim() && !plateInput.trim())
          }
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
