/**
 * Client-safe VIN & Turkish License Plate Barcode + Shadow-Removing Adaptive OCR Engine.
 * Brand-agnostic (any ISO 3779 starting letter/digit), line-isolated (never merges
 * adjacent lines such as Engine No + Weight), and strictly Zero-Knowledge.
 */

import { TR_PLATE_REGEX, VIN_ISO_REGEX } from "@/lib/format-validation";

export type ScannerMode = "vin" | "plate";
export type OcrSurfaceMode = "auto" | "paper" | "windshield";

/**
 * Strict character whitelists for Tesseract OCR:
 * - VIN: excludes forbidden I, O, Q and all punctuation so 1/I, 0/O and glare marks never corrupt reads.
 * - Plate: uppercase alphanumeric + space for Turkish license plates.
 */
export const VIN_TESSERACT_WHITELIST = "0123456789ABCDEFGHJKLMNPRSTUVWXYZ";
export const PLATE_TESSERACT_WHITELIST = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ ";

export interface ScanGuideBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Single-line horizontal strip for VIN capture: wide (92%) and thin (18%)
 * so Engine No above and Weight below on Turkish registrations (or glare on windshields) stay outside.
 */
export const VIN_SCAN_GUIDE_BOX: ScanGuideBox = {
  x: 0.04,
  y: 0.40,
  w: 0.92,
  h: 0.18,
};

export const PLATE_SCAN_GUIDE_BOX: ScanGuideBox = {
  x: 0.06,
  y: 0.30,
  w: 0.88,
  h: 0.36,
};

export const SCAN_GUIDE_BOX: ScanGuideBox = VIN_SCAN_GUIDE_BOX;

const STOP_LABEL_WORDS = new Set([
  "MOTOR",
  "AGIRLIGI",
  "AZAMI",
  "YUKLU",
  "TARIHI",
  "MARKA",
  "MODEL",
  "CINSI",
  "TIPI",
  "PLAKA",
  "RUHSAT",
  "SAHIBI",
  "TESCIL",
  "SILINDIR",
  "HACMI",
  "KOLTUK",
  "SAYISI",
  "RENGI",
  "YAKIT",
]);

const ISO_TRANSLIT: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
  "0": 0, "1": 1, "2": 2, "3": 3, "4": 4,
  "5": 5, "6": 6, "7": 7, "8": 8, "9": 9,
};

const ISO_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
const MODEL_YEAR_REGEX = /^[A-HJ-NPR-TV-Y1-9]$/;

export function passesIso3779CheckDigit(vin: string): boolean {
  if (!VIN_ISO_REGEX.test(vin)) return false;
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const val = ISO_TRANSLIT[vin[i]];
    if (val === undefined) return false;
    sum += val * ISO_WEIGHTS[i];
  }
  const rem = sum % 11;
  const expected = rem === 10 ? "X" : String(rem);
  return vin[8] === expected;
}

function repairCommonVinConfusions(raw17: string, repairTail: boolean): string {
  const chars = raw17
    .toUpperCase()
    .split("")
    .map((ch) => {
      if (ch === "I") return "1";
      if (ch === "O" || ch === "Q") return "0";
      return ch;
    });

  if (repairTail) {
    for (let i = 12; i < 17; i++) {
      const ch = chars[i];
      if (ch === "S") chars[i] = "5";
      else if (ch === "B") chars[i] = "8";
      else if (ch === "G") chars[i] = "6";
      else if (ch === "Z") chars[i] = "2";
      else if (ch === "D") chars[i] = "0";
      else if (ch === "T") chars[i] = "7";
    }
  }

  return chars.join("");
}

function passesVinStructuralFilter(vin: string): boolean {
  if (!VIN_ISO_REGEX.test(vin)) return false;
  if (vin[0] === "0") return false;
  if (/(.)\1{6,}/.test(vin)) return false;

  const letterCount = (vin.match(/[A-Z]/g) ?? []).length;
  const digitCount = (vin.match(/\d/g) ?? []).length;
  if (letterCount < 3 || digitCount < 4) return false;

  const last4Digits = (vin.slice(13).match(/\d/g) ?? []).length;
  if (last4Digits < 3) return false;

  return true;
}

function scoreVinCandidate(
  candidate: string,
  kindScore: number,
  hasAnchorContext: boolean,
  wasRepaired: boolean
): number {
  if (!passesVinStructuralFilter(candidate)) return -1;

  let score = kindScore;
  if (hasAnchorContext) score += 20;
  if (passesIso3779CheckDigit(candidate)) score += 20;
  if (/^\d{5}$/.test(candidate.slice(12))) score += 15;
  if (MODEL_YEAR_REGEX.test(candidate[9])) score += 10;
  if (!wasRepaired) score += 10;

  return score;
}

/**
 * Normalizes and validates raw barcode payloads (e.g., Code 39 windshield labels
 * often prepend an extra "I" control character before the 17-character VIN).
 */
export function normalizeBarcodeCandidate(raw: string): string | null {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const candidates: string[] = [];

  if (cleaned.length === 17) {
    candidates.push(cleaned);
  } else if (cleaned.length === 18 && cleaned.startsWith("I")) {
    candidates.push(cleaned.slice(1));
  } else if (cleaned.length > 17) {
    for (let i = 0; i <= cleaned.length - 17; i++) {
      candidates.push(cleaned.slice(i, i + 17));
    }
  }

  for (const cand of candidates) {
    const repaired = repairCommonVinConfusions(cand, false);
    if (passesVinStructuralFilter(cand)) return cand;
    if (passesVinStructuralFilter(repaired)) return repaired;
  }
  return null;
}

function repairPlateSegmentDigits(raw: string): string {
  return raw
    .replace(/O/g, "0")
    .replace(/Q/g, "0")
    .replace(/I/g, "1")
    .replace(/L/g, "1");
}

function extractTurkishPlate(rawUpper: string): string | undefined {
  const tokens = rawUpper.replace(/\s+/g, " ").trim();
  const candidates: string[] = [];

  const spacedMatch = tokens.matchAll(
    /\b([0-9OILQ]{2})\s*([A-Z]{1,3})\s*([0-9OILQ]{2,4})\b/g
  );
  for (const m of spacedMatch) {
    const p1 = repairPlateSegmentDigits(m[1]);
    const p2 = m[2];
    const p3 = repairPlateSegmentDigits(m[3]);
    candidates.push(`${p1}${p2}${p3}`);
  }

  const compact = tokens.replace(/\s+/g, "");
  const compactMatch = compact.matchAll(
    /(0[1-9]|[1-7][0-9]|8[01])([A-Z]{1,3})(\d{2,4})/g
  );
  for (const m of compactMatch) {
    candidates.push(`${m[1]}${m[2]}${m[3]}`);
  }

  for (const cand of candidates) {
    if (TR_PLATE_REGEX.test(cand)) return cand;
  }
  return undefined;
}

export interface ExtractedOcrResult {
  vin?: string;
  vinScore: number;
  plate?: string;
}

/**
 * Extracts and scores VIN & Turkish License Plate candidates strictly line-by-line
 * (NEVER merges separate lines together) and brand-agnostically (any ISO starting char).
 */
export function extractBestVinAndPlate(
  rawText: string,
  mode: ScannerMode | "auto" = "auto"
): ExtractedOcrResult {
  const normalizedUpper = rawText
    .toUpperCase()
    .replace(/[İ]/g, "I")
    .replace(/[Ş]/g, "S")
    .replace(/[Ğ]/g, "G")
    .replace(/[Ü]/g, "U")
    .replace(/[Ö]/g, "O")
    .replace(/[Ç]/g, "C")
    .replace(/[^A-Z0-9()\n.\s:/-]/g, " ");

  let bestVin: string | undefined;
  let bestScore = -1;

  if (mode === "vin" || mode === "auto") {
    const anchorRegex = /\b(SASE|SASI|VIN|CHASSIS|NO)\b|\(E\)|\bE\./i;
    const lines = normalizedUpper.split(/\r?\n+/);

    const evaluateCandidate = (
      raw17: string,
      kindScore: number,
      hasAnchor: boolean
    ) => {
      const variants: Array<{ val: string; repaired: boolean }> = [
        { val: raw17, repaired: false },
        { val: repairCommonVinConfusions(raw17, false), repaired: true },
        { val: repairCommonVinConfusions(raw17, true), repaired: true },
      ];
      for (const variant of variants) {
        const score = scoreVinCandidate(
          variant.val,
          kindScore,
          hasAnchor,
          variant.repaired
        );
        if (score > bestScore) {
          bestScore = score;
          bestVin = variant.val;
        }
      }
    };

    for (const line of lines) {
      const hasAnchor = anchorRegex.test(line);
      const rawTokens = line.split(/[^A-Z0-9]+/).filter(Boolean);
      const cleanTokens = rawTokens.filter((t) => !STOP_LABEL_WORDS.has(t));

      for (const tok of cleanTokens) {
        if (tok.length === 17) {
          evaluateCandidate(tok, 40, hasAnchor);
        } else if (tok.length > 17) {
          for (let i = 0; i <= tok.length - 17; i++) {
            evaluateCandidate(tok.slice(i, i + 17), 15, hasAnchor);
          }
        }
      }

      // Same-line consecutive short tokens totaling 17 chars (e.g. spaced VIN)
      for (let start = 0; start < cleanTokens.length; start++) {
        let joined = "";
        for (let end = start; end < cleanTokens.length && joined.length < 17; end++) {
          joined += cleanTokens[end];
          if (end > start && joined.length === 17) {
            evaluateCandidate(joined, 20, hasAnchor);
            break;
          }
        }
      }
    }
  }

  const confidentVin = bestScore >= 30 ? bestVin : undefined;
  const plate =
    mode === "plate" || mode === "auto"
      ? extractTurkishPlate(normalizedUpper.replace(/[^A-Z0-9\s]/g, " "))
      : undefined;

  return {
    vin: confidentVin,
    vinScore: bestScore,
    plate,
  };
}

export interface BarcodeDecodeResult {
  vin: string;
  format: string;
}

interface NativeBarcodeDetector {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue?: string; format?: string }>>;
}

export async function decodeVinFromBarcodeCanvas(
  canvas: HTMLCanvasElement
): Promise<BarcodeDecodeResult | null> {
  const DetectorCtor = (
    globalThis as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector;
    }
  ).BarcodeDetector;

  if (typeof DetectorCtor === "function") {
    try {
      const detector = new DetectorCtor({
        formats: ["code_39", "code_128", "data_matrix", "qr_code"],
      });
      const hits = await detector.detect(canvas);
      for (const hit of hits) {
        if (!hit.rawValue) continue;
        const vin = normalizeBarcodeCandidate(hit.rawValue);
        if (vin) {
          return { vin, format: hit.format || "barcode" };
        }
      }
    } catch {
      // Fallback to ZXing below
    }
  }

  try {
    const zxing = await import("@zxing/library");
    const hints = new Map();
    hints.set(zxing.DecodeHintType.TRY_HARDER, true);
    hints.set(zxing.DecodeHintType.POSSIBLE_FORMATS, [
      zxing.BarcodeFormat.CODE_39,
      zxing.BarcodeFormat.CODE_128,
      zxing.BarcodeFormat.DATA_MATRIX,
      zxing.BarcodeFormat.QR_CODE,
    ]);

    const reader = new zxing.MultiFormatReader();
    reader.setHints(hints);

    const luminance = new zxing.HTMLCanvasElementLuminanceSource(canvas, true);
    const bitmap = new zxing.BinaryBitmap(new zxing.HybridBinarizer(luminance));
    const result = reader.decode(bitmap);
    const text = result.getText();
    if (text) {
      const vin = normalizeBarcodeCandidate(text);
      if (vin) {
        return { vin, format: String(result.getBarcodeFormat()) };
      }
    }
  } catch {
    // Expected when frame does not contain a barcode
  }

  return null;
}

export interface PreprocessedOcrCanvases {
  adaptiveCanvas: HTMLCanvasElement;
  invertedAdaptiveCanvas: HTMLCanvasElement;
  contrastCanvas: HTMLCanvasElement;
  invertedContrastCanvas: HTMLCanvasElement;
  detectedDarkBackground: boolean;
  previewDataUrl: string;
}

/**
 * Maps a normalized overlay guide box drawn over an `object-cover` <video> element
 * onto the exact normalized (x, y, w, h) region inside the underlying video frame pixels.
 */
export function computeObjectCoverCropBox(
  video: HTMLVideoElement,
  guideBox: ScanGuideBox
): ScanGuideBox {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const cw = video.clientWidth;
  const ch = video.clientHeight;

  if (!vw || !vh || !cw || !ch) {
    return guideBox;
  }

  const videoRatio = vw / vh;
  const containerRatio = cw / ch;

  let visibleX = 0;
  let visibleY = 0;
  let visibleW = 1;
  let visibleH = 1;

  if (videoRatio > containerRatio) {
    // Video is wider than container: left and right edges are cropped off
    visibleW = containerRatio / videoRatio;
    visibleX = (1 - visibleW) / 2;
  } else if (videoRatio < containerRatio) {
    // Video is taller than container: top and bottom edges are cropped off
    visibleH = videoRatio / containerRatio;
    visibleY = (1 - visibleH) / 2;
  }

  const x = Math.max(0, Math.min(1, visibleX + guideBox.x * visibleW));
  const y = Math.max(0, Math.min(1, visibleY + guideBox.y * visibleH));
  const w = Math.max(0.05, Math.min(1 - x, guideBox.w * visibleW));
  const h = Math.max(0.05, Math.min(1 - y, guideBox.h * visibleH));

  return { x, y, w, h };
}

/**
 * Crops the requested box (or full image if null), upscales for crisp glyphs,
 * and builds both light-paper and dark-windshield (inverted) preprocessed canvases:
 * - `adaptiveCanvas`: Bradley-Roth local adaptive B/W (dark text on light paper)
 * - `invertedAdaptiveCanvas`: inverted local adaptive B/W (silver/white text on dark windshield/plate)
 * - `contrastCanvas`: grayscale with 2%-98% glare-clipping contrast stretch
 * - `invertedContrastCanvas`: inverted grayscale contrast stretch fallback
 * - `detectedDarkBackground`: true when average luminance < 118
 */
export function buildPreprocessedOcrCanvases(
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  cropBox: ScanGuideBox | null = VIN_SCAN_GUIDE_BOX
): PreprocessedOcrCanvases {
  let srcW = 1280;
  let srcH = 720;

  if (source instanceof HTMLVideoElement) {
    srcW = source.videoWidth || 1280;
    srcH = source.videoHeight || 720;
  } else if (source instanceof HTMLImageElement) {
    srcW = source.naturalWidth || source.width || 1280;
    srcH = source.naturalHeight || source.height || 720;
  } else {
    srcW = source.width || 1280;
    srcH = source.height || 720;
  }

  const pad = cropBox ? 0.015 : 0;
  const gx = cropBox ? Math.max(0, cropBox.x - pad) : 0;
  const gy = cropBox ? Math.max(0, cropBox.y - pad) : 0;
  const gw = cropBox ? Math.min(1 - gx, cropBox.w + pad * 2) : 1;
  const gh = cropBox ? Math.min(1 - gy, cropBox.h + pad * 2) : 1;

  const cropX = Math.round(srcW * gx);
  const cropY = Math.round(srcH * gy);
  const cropW = Math.max(80, Math.round(srcW * gw));
  const cropH = Math.max(40, Math.round(srcH * gh));

  const targetW = Math.min(1600, Math.max(1150, cropW));
  const targetH = Math.max(100, Math.round((cropH / cropW) * targetW));

  const contrastCanvas = document.createElement("canvas");
  contrastCanvas.width = targetW;
  contrastCanvas.height = targetH;
  const cCtx = contrastCanvas.getContext("2d", { willReadFrequently: true });

  const invertedContrastCanvas = document.createElement("canvas");
  invertedContrastCanvas.width = targetW;
  invertedContrastCanvas.height = targetH;
  const icCtx = invertedContrastCanvas.getContext("2d", { willReadFrequently: true });

  const adaptiveCanvas = document.createElement("canvas");
  adaptiveCanvas.width = targetW;
  adaptiveCanvas.height = targetH;
  const aCtx = adaptiveCanvas.getContext("2d", { willReadFrequently: true });

  const invertedAdaptiveCanvas = document.createElement("canvas");
  invertedAdaptiveCanvas.width = targetW;
  invertedAdaptiveCanvas.height = targetH;
  const iaCtx = invertedAdaptiveCanvas.getContext("2d", { willReadFrequently: true });

  if (cCtx && icCtx && aCtx && iaCtx) {
    cCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH);
    const previewDataUrl = contrastCanvas.toDataURL("image/jpeg", 0.78);

    const imgData = cCtx.getImageData(0, 0, targetW, targetH);
    const pixels = imgData.data;
    const totalPixels = targetW * targetH;
    const gray = new Uint8Array(totalPixels);
    const hist = new Uint32Array(256);
    let lumSum = 0;

    for (let i = 0, p = 0; i < totalPixels; i++, p += 4) {
      const lum = Math.round(
        0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2]
      );
      gray[i] = lum;
      hist[lum]++;
      lumSum += lum;
    }

    const avgLum = lumSum / Math.max(1, totalPixels);
    const detectedDarkBackground = avgLum < 118;

    // 1. Shared integral image for Bradley-Roth local adaptive thresholding
    const integral = new Float64Array(totalPixels);
    for (let y = 0; y < targetH; y++) {
      let rowSum = 0;
      const rowOffset = y * targetW;
      for (let x = 0; x < targetW; x++) {
        rowSum += gray[rowOffset + x];
        integral[rowOffset + x] =
          y > 0 ? integral[(y - 1) * targetW + x] + rowSum : rowSum;
      }
    }

    const radius = Math.max(12, Math.min(28, Math.round(targetH * 0.12)));
    const adaptImg = aCtx.createImageData(targetW, targetH);
    const adaptPixels = adaptImg.data;
    const invAdaptImg = iaCtx.createImageData(targetW, targetH);
    const invAdaptPixels = invAdaptImg.data;
    const darkTextFactor = 0.88;
    const lightTextFactor = 1.12;

    for (let y = 0; y < targetH; y++) {
      const y1 = Math.max(0, y - radius);
      const y2 = Math.min(targetH - 1, y + radius);
      const rowOffset = y * targetW;

      for (let x = 0; x < targetW; x++) {
        const x1 = Math.max(0, x - radius);
        const x2 = Math.min(targetW - 1, x + radius);
        const count = (x2 - x1 + 1) * (y2 - y1 + 1);

        const sum =
          integral[y2 * targetW + x2] -
          (y1 > 0 ? integral[(y1 - 1) * targetW + x2] : 0) -
          (x1 > 0 ? integral[y2 * targetW + (x1 - 1)] : 0) +
          (y1 > 0 && x1 > 0 ? integral[(y1 - 1) * targetW + (x1 - 1)] : 0);

        const idx = rowOffset + x;
        const p = idx * 4;

        // Paper mode: dark glyphs become black (0), light paper becomes white (255)
        const val = gray[idx] * count < sum * darkTextFactor ? 0 : 255;
        adaptPixels[p] = val;
        adaptPixels[p + 1] = val;
        adaptPixels[p + 2] = val;
        adaptPixels[p + 3] = 255;

        // Windshield mode: bright/silver glyphs on dark glass become black (0), dark glass becomes white (255)
        const invVal = gray[idx] * count > sum * lightTextFactor ? 0 : 255;
        invAdaptPixels[p] = invVal;
        invAdaptPixels[p + 1] = invVal;
        invAdaptPixels[p + 2] = invVal;
        invAdaptPixels[p + 3] = 255;
      }
    }
    aCtx.putImageData(adaptImg, 0, 0);
    iaCtx.putImageData(invAdaptImg, 0, 0);

    // 2. Grayscale contrast stretch (2%-98%) to suppress specular windshield glare
    const lowTarget = Math.floor(totalPixels * 0.02);
    const highTarget = Math.floor(totalPixels * 0.98);
    let cum = 0;
    let pLow = 0;
    let pHigh = 255;

    for (let v = 0; v < 256; v++) {
      cum += hist[v];
      if (cum >= lowTarget) {
        pLow = v;
        break;
      }
    }
    cum = 0;
    for (let v = 0; v < 256; v++) {
      cum += hist[v];
      if (cum >= highTarget) {
        pHigh = v;
        break;
      }
    }

    const span = Math.max(16, pHigh - pLow);
    const invImgData = icCtx.createImageData(targetW, targetH);
    const invPixels = invImgData.data;

    for (let i = 0, p = 0; i < totalPixels; i++, p += 4) {
      const stretched = Math.max(
        0,
        Math.min(255, Math.round(((gray[i] - pLow) * 255) / span))
      );
      pixels[p] = stretched;
      pixels[p + 1] = stretched;
      pixels[p + 2] = stretched;

      const inverted = 255 - stretched;
      invPixels[p] = inverted;
      invPixels[p + 1] = inverted;
      invPixels[p + 2] = inverted;
      invPixels[p + 3] = 255;
    }
    cCtx.putImageData(imgData, 0, 0);
    icCtx.putImageData(invImgData, 0, 0);

    return {
      adaptiveCanvas,
      invertedAdaptiveCanvas,
      contrastCanvas,
      invertedContrastCanvas,
      detectedDarkBackground,
      previewDataUrl,
    };
  }

  return {
    adaptiveCanvas,
    invertedAdaptiveCanvas,
    contrastCanvas,
    invertedContrastCanvas,
    detectedDarkBackground: false,
    previewDataUrl: "",
  };
}

/**
 * Crops the requested region (if provided), resizes down to maxWidth (default 1280px),
 * and encodes as a compact JPEG for fast server-side NVIDIA NIM OCR uploads.
 */
export function buildOptimizedOcrJpeg(
  source: HTMLCanvasElement | HTMLImageElement | HTMLVideoElement,
  cropRegion: ScanGuideBox | null,
  maxWidth = 1280,
  quality = 0.82
): { base64: string; dataUrl: string; width: number; height: number } | null {
  const srcW =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source instanceof HTMLImageElement
        ? source.naturalWidth || source.width
        : source.width;
  const srcH =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source instanceof HTMLImageElement
        ? source.naturalHeight || source.height
        : source.height;

  if (!srcW || !srcH) return null;

  const region = cropRegion ?? { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.max(0, Math.min(srcW - 1, Math.round(region.x * srcW)));
  const sy = Math.max(0, Math.min(srcH - 1, Math.round(region.y * srcH)));
  const sw = Math.max(1, Math.min(srcW - sx, Math.round(region.w * srcW)));
  const sh = Math.max(1, Math.min(srcH - sy, Math.round(region.h * srcH)));

  const scale = sw > maxWidth ? maxWidth / sw : 1;
  const targetW = Math.max(1, Math.round(sw * scale));
  const targetH = Math.max(1, Math.round(sh * scale));

  const outCanvas = document.createElement("canvas");
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetW, targetH);

  const dataUrl = outCanvas.toDataURL("image/jpeg", quality);
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const base64 = dataUrl.slice(commaIdx + 1);
  if (!base64) return null;

  return { base64, dataUrl, width: targetW, height: targetH };
}
