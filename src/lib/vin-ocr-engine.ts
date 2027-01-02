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
  tableLinesRemoved: boolean;
  previewDataUrl: string;
}

export interface IsolatedVinCellResult {
  cleanedGray: Uint8Array;
  width: number;
  height: number;
  tableLinesRemoved: boolean;
  bgLum: number;
}

/**
 * Pure, brand-agnostic table-line remover & middle-cell isolator for vehicle registration
 * photos (e.g., Turkish ruhsat rows where black horizontal/vertical grid lines sit right
 * above and below the 17-char VIN and cause Tesseract LSTM to collapse output).
 */
export function isolateVinCellBand(
  gray: Uint8Array,
  width: number,
  height: number
): IsolatedVinCellResult {
  const totalPixels = width * height;
  if (width < 40 || height < 24 || gray.length !== totalPixels) {
    return {
      cleanedGray: gray,
      width,
      height,
      tableLinesRemoved: false,
      bgLum: 220,
    };
  }

  // 1. Estimate light-paper background luminance via 65th percentile (ignoring pure white margins if any)
  const hist = new Uint32Array(256);
  let nonWhiteCount = 0;
  for (let i = 0; i < totalPixels; i++) {
    const v = gray[i];
    hist[v]++;
    if (v <= 245) nonWhiteCount++;
  }
  const useNonWhite = nonWhiteCount > totalPixels * 0.25;
  const targetPool = useNonWhite ? nonWhiteCount : totalPixels;
  const maxVal = useNonWhite ? 245 : 255;
  const bgTarget = Math.floor(targetPool * 0.65);
  let cum = 0;
  let bgLum = 220;
  for (let v = 0; v <= maxVal; v++) {
    cum += hist[v];
    if (cum >= bgTarget) {
      bgLum = v;
      break;
    }
  }
  const darkThreshold = Math.min(145, Math.round(bgLum * 0.72));

  // 2. Detect horizontal table rule rows strictly by long contiguous dark runs
  // (Bold VIN glyphs can reach darkRatio=0.49, but their max horizontal run is only ~0.04!)
  const isRuleRow = new Uint8Array(height);
  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    let curRun = 0;
    let gap = 0;
    let maxRun = 0;

    for (let x = 0; x < width; x++) {
      if (gray[rowOff + x] < darkThreshold) {
        curRun += 1 + gap;
        gap = 0;
        if (curRun > maxRun) maxRun = curRun;
      } else if (curRun > 0 && gap < 2) {
        gap++;
      } else {
        curRun = 0;
        gap = 0;
      }
    }

    const longestRunRatio = maxRun / width;
    if (longestRunRatio >= 0.28) {
      isRuleRow[y] = 1;
    }
  }

  // Check if any horizontal rule exists
  let hasHorizontalRule = false;
  for (let y = 0; y < height; y++) {
    if (isRuleRow[y]) {
      hasHorizontalRule = true;
      break;
    }
  }

  // Dilate rule mask vertically so thick/anti-aliased line edges are excluded completely
  const ruleMask = new Uint8Array(height);
  if (hasHorizontalRule) {
    const pad = Math.max(2, Math.round(height * 0.03));
    for (let y = 0; y < height; y++) {
      if (!isRuleRow[y]) continue;
      const y1 = Math.max(0, y - pad);
      const y2 = Math.min(height - 1, y + pad);
      for (let yy = y1; yy <= y2; yy++) {
        ruleMask[yy] = 1;
      }
    }
  }

  // 3. Collect clean horizontal bands between rule lines & pick the one closest to vertical center
  const minBandHeight = Math.max(10, Math.round(height * 0.14));
  const bands: Array<{ yStart: number; yEnd: number; inkDensity: number }> = [];

  if (hasHorizontalRule) {
    let start = -1;
    for (let y = 0; y <= height; y++) {
      const open = y < height && ruleMask[y] === 0;
      if (open && start === -1) {
        start = y;
      } else if (!open && start !== -1) {
        const end = y - 1;
        const bandH = end - start + 1;
        if (bandH >= minBandHeight) {
          let ink = 0;
          for (let yy = start; yy <= end; yy++) {
            const off = yy * width;
            for (let x = 0; x < width; x++) {
              if (gray[off + x] < darkThreshold) ink++;
            }
          }
          const density = ink / (bandH * width);
          bands.push({ yStart: start, yEnd: end, inkDensity: density });
        }
        start = -1;
      }
    }
  }

  let selectedStart = 0;
  let selectedEnd = height - 1;
  let tableLinesRemoved = false;

  if (bands.length > 0) {
    const centerY = Math.floor(height * 0.5);
    const containing = bands.find(
      (b) => centerY >= b.yStart && centerY <= b.yEnd && b.inkDensity > 0.008
    );
    let chosen = containing;
    if (!chosen) {
      chosen = bands
        .filter((b) => b.inkDensity > 0.008)
        .sort((a, b) => {
          const da = Math.abs((a.yStart + a.yEnd) / 2 - centerY);
          const db = Math.abs((b.yStart + b.yEnd) / 2 - centerY);
          return da - db;
        })[0];
    }
    if (chosen) {
      selectedStart = chosen.yStart;
      selectedEnd = chosen.yEnd;
      tableLinesRemoved = selectedStart > 0 || selectedEnd < height - 1;
    }
  }

  const bandH = selectedEnd - selectedStart + 1;
  const bandGray = new Uint8Array(width * bandH);
  for (let y = 0; y < bandH; y++) {
    const srcOff = (selectedStart + y) * width;
    const dstOff = y * width;
    bandGray.set(gray.subarray(srcOff, srcOff + width), dstOff);
  }

  // 4. Erase vertical cell separator lines (>= 75% contiguous dark height inside band)
  const vRuleCols = new Uint8Array(width);
  let removedVertical = false;
  for (let x = 0; x < width; x++) {
    let curRun = 0;
    let gap = 0;
    let maxRun = 0;
    for (let y = 0; y < bandH; y++) {
      if (bandGray[y * width + x] < darkThreshold) {
        curRun += 1 + gap;
        gap = 0;
        if (curRun > maxRun) maxRun = curRun;
      } else if (curRun > 0 && gap < 2) {
        gap++;
      } else {
        curRun = 0;
        gap = 0;
      }
    }
    if (maxRun >= bandH * 0.75) {
      const x1 = Math.max(0, x - 1);
      const x2 = Math.min(width - 1, x + 1);
      for (let xx = x1; xx <= x2; xx++) vRuleCols[xx] = 1;
      removedVertical = true;
    }
  }

  if (removedVertical) {
    for (let x = 0; x < width; x++) {
      if (!vRuleCols[x]) continue;
      for (let y = 0; y < bandH; y++) {
        bandGray[y * width + x] = bgLum;
      }
    }
    tableLinesRemoved = true;
  }

  // 5. Trim empty vertical space & stray corner glyphs (e.g. last letter of upper row label)
  // while keeping generous serif margin around the dense main text row.
  const rowDark = new Uint32Array(bandH);
  let maxRowDark = 0;
  for (let y = 0; y < bandH; y++) {
    let c = 0;
    const off = y * width;
    for (let x = 0; x < width; x++) {
      if (bandGray[off + x] < darkThreshold) c++;
    }
    rowDark[y] = c;
    if (c > maxRowDark) maxRowDark = c;
  }

  let trimTop = 0;
  let trimBottom = bandH - 1;
  if (maxRowDark >= 12) {
    const activeRowT = Math.max(8, Math.round(maxRowDark * 0.18));
    while (trimTop < bandH && rowDark[trimTop] < activeRowT) trimTop++;
    while (trimBottom > trimTop && rowDark[trimBottom] < activeRowT) trimBottom--;
    const serifPad = Math.max(10, Math.min(18, Math.round((trimBottom - trimTop + 1) * 0.24)));
    trimTop = Math.max(0, trimTop - serifPad);
    trimBottom = Math.min(bandH - 1, trimBottom + serifPad);
    if (trimTop > 0 || trimBottom < bandH - 1) {
      tableLinesRemoved = true;
    }
  }

  const finalH = trimBottom - trimTop + 1;
  const cleanedGray = new Uint8Array(width * finalH);
  for (let y = 0; y < finalH; y++) {
    const srcOff = (trimTop + y) * width;
    cleanedGray.set(bandGray.subarray(srcOff, srcOff + width), y * width);
  }

  return {
    cleanedGray,
    width,
    height: finalH,
    tableLinesRemoved,
    bgLum,
  };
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
 * removes horizontal/vertical registration table lines in light-paper VIN mode,
 * adds clean white quiet-zone padding, and builds contrast + adaptive B/W canvases.
 */
export function buildPreprocessedOcrCanvases(
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  cropBox: ScanGuideBox | null = VIN_SCAN_GUIDE_BOX,
  mode: ScannerMode = "vin"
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

  const targetW =
    mode === "vin"
      ? Math.min(1400, Math.max(960, Math.round(cropW * 2.2)))
      : Math.min(1600, Math.max(1150, cropW));
  const targetH = Math.max(96, Math.round((cropH / cropW) * targetW));

  const rawCanvas = document.createElement("canvas");
  rawCanvas.width = targetW;
  rawCanvas.height = targetH;
  const rawCtx = rawCanvas.getContext("2d", { willReadFrequently: true });

  const contrastCanvas = document.createElement("canvas");
  const invertedContrastCanvas = document.createElement("canvas");
  const adaptiveCanvas = document.createElement("canvas");
  const invertedAdaptiveCanvas = document.createElement("canvas");

  const cCtx = contrastCanvas.getContext("2d", { willReadFrequently: true });
  const icCtx = invertedContrastCanvas.getContext("2d", { willReadFrequently: true });
  const aCtx = adaptiveCanvas.getContext("2d", { willReadFrequently: true });
  const iaCtx = invertedAdaptiveCanvas.getContext("2d", { willReadFrequently: true });

  if (rawCtx && cCtx && icCtx && aCtx && iaCtx) {
    rawCtx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH);

    const rawImgData = rawCtx.getImageData(0, 0, targetW, targetH);
    const rawPixels = rawImgData.data;
    const rawTotal = targetW * targetH;
    const rawGray = new Uint8Array(rawTotal);
    let lumSum = 0;

    for (let i = 0, p = 0; i < rawTotal; i++, p += 4) {
      const lum = Math.round(
        0.299 * rawPixels[p] + 0.587 * rawPixels[p + 1] + 0.114 * rawPixels[p + 2]
      );
      rawGray[i] = lum;
      lumSum += lum;
    }

    const avgLum = lumSum / Math.max(1, rawTotal);
    const detectedDarkBackground = avgLum < 75;

    // Isolate the middle VIN cell band & erase black horizontal/vertical table borders
    let activeGray: Uint8Array = rawGray;
    let workW = targetW;
    let workH = targetH;
    let tableLinesRemoved = false;
    let isolatedBgLum = 220;

    if (mode === "vin" && !detectedDarkBackground) {
      const isolated = isolateVinCellBand(rawGray, targetW, targetH);
      activeGray = isolated.cleanedGray;
      workW = isolated.width;
      workH = isolated.height;
      tableLinesRemoved = isolated.tableLinesRemoved;
      isolatedBgLum = isolated.bgLum;
    }

    const workTotal = workW * workH;
    const hist = new Uint32Array(256);
    for (let i = 0; i < workTotal; i++) {
      hist[activeGray[i]]++;
    }

    // White quiet-zone padding helps Tesseract 5 LSTM recognize edge glyphs accurately
    const padX = mode === "vin" && !detectedDarkBackground ? 24 : 0;
    const padY = mode === "vin" && !detectedDarkBackground ? 20 : 0;
    const outW = workW + padX * 2;
    const outH = workH + padY * 2;

    for (const c of [
      contrastCanvas,
      invertedContrastCanvas,
      adaptiveCanvas,
      invertedAdaptiveCanvas,
    ]) {
      c.width = outW;
      c.height = outH;
    }

    // Pre-fill quiet-zone margins (white for normal OCR, white for inverted B/W output)
    cCtx.fillStyle = "#FFFFFF";
    cCtx.fillRect(0, 0, outW, outH);
    icCtx.fillStyle = "#FFFFFF";
    icCtx.fillRect(0, 0, outW, outH);
    aCtx.fillStyle = "#FFFFFF";
    aCtx.fillRect(0, 0, outW, outH);
    iaCtx.fillStyle = "#FFFFFF";
    iaCtx.fillRect(0, 0, outW, outH);

    // 1. B/W threshold canvas:
    // - For light-paper VIN strips, global paper-calibrated threshold keeps sharp glyph shapes (avoids hollowing/breaks).
    // - For plates / dark windshields, Bradley-Roth local adaptive threshold suppresses uneven glare.
    const adaptImg = aCtx.createImageData(workW, workH);
    const adaptPixels = adaptImg.data;
    const invAdaptImg = iaCtx.createImageData(workW, workH);
    const invAdaptPixels = invAdaptImg.data;

    if (mode === "vin" && !detectedDarkBackground) {
      const darkT = Math.min(145, Math.round(isolatedBgLum * 0.72));
      for (let i = 0, p = 0; i < workTotal; i++, p += 4) {
        const val = activeGray[i] < darkT ? 0 : 255;
        adaptPixels[p] = val;
        adaptPixels[p + 1] = val;
        adaptPixels[p + 2] = val;
        adaptPixels[p + 3] = 255;

        const invVal = 255 - val;
        invAdaptPixels[p] = invVal;
        invAdaptPixels[p + 1] = invVal;
        invAdaptPixels[p + 2] = invVal;
        invAdaptPixels[p + 3] = 255;
      }
    } else {
      const integral = new Float64Array(workTotal);
      for (let y = 0; y < workH; y++) {
        let rowSum = 0;
        const rowOffset = y * workW;
        for (let x = 0; x < workW; x++) {
          rowSum += activeGray[rowOffset + x];
          integral[rowOffset + x] =
            y > 0 ? integral[(y - 1) * workW + x] + rowSum : rowSum;
        }
      }

      const radius = Math.max(12, Math.min(28, Math.round(workH * 0.16)));
      const darkTextFactor = 0.88;
      const lightTextFactor = 1.12;

      for (let y = 0; y < workH; y++) {
        const y1 = Math.max(0, y - radius);
        const y2 = Math.min(workH - 1, y + radius);
        const rowOffset = y * workW;

        for (let x = 0; x < workW; x++) {
          const x1 = Math.max(0, x - radius);
          const x2 = Math.min(workW - 1, x + radius);
          const count = (x2 - x1 + 1) * (y2 - y1 + 1);

          const sum =
            integral[y2 * workW + x2] -
            (y1 > 0 ? integral[(y1 - 1) * workW + x2] : 0) -
            (x1 > 0 ? integral[y2 * workW + (x1 - 1)] : 0) +
            (y1 > 0 && x1 > 0 ? integral[(y1 - 1) * workW + (x1 - 1)] : 0);

          const idx = rowOffset + x;
          const p = idx * 4;

          const val = activeGray[idx] * count < sum * darkTextFactor ? 0 : 255;
          adaptPixels[p] = val;
          adaptPixels[p + 1] = val;
          adaptPixels[p + 2] = val;
          adaptPixels[p + 3] = 255;

          const invVal = activeGray[idx] * count > sum * lightTextFactor ? 0 : 255;
          invAdaptPixels[p] = invVal;
          invAdaptPixels[p + 1] = invVal;
          invAdaptPixels[p + 2] = invVal;
          invAdaptPixels[p + 3] = 255;
        }
      }
    }
    aCtx.putImageData(adaptImg, padX, padY);
    iaCtx.putImageData(invAdaptImg, padX, padY);

    // 2. Grayscale contrast stretch (2%-98%) to suppress shadows & glare
    const lowTarget = Math.floor(workTotal * 0.02);
    const highTarget = Math.floor(workTotal * 0.98);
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
    const cImgData = cCtx.createImageData(workW, workH);
    const cPixels = cImgData.data;
    const invImgData = icCtx.createImageData(workW, workH);
    const invPixels = invImgData.data;

    for (let i = 0, p = 0; i < workTotal; i++, p += 4) {
      const stretched = Math.max(
        0,
        Math.min(255, Math.round(((activeGray[i] - pLow) * 255) / span))
      );
      cPixels[p] = stretched;
      cPixels[p + 1] = stretched;
      cPixels[p + 2] = stretched;
      cPixels[p + 3] = 255;

      const inverted = 255 - stretched;
      invPixels[p] = inverted;
      invPixels[p + 1] = inverted;
      invPixels[p + 2] = inverted;
      invPixels[p + 3] = 255;
    }
    cCtx.putImageData(cImgData, padX, padY);
    icCtx.putImageData(invImgData, padX, padY);

    // Show the isolated cleaned band when table lines were stripped so user sees the fix
    const previewDataUrl = tableLinesRemoved
      ? contrastCanvas.toDataURL("image/jpeg", 0.78)
      : rawCanvas.toDataURL("image/jpeg", 0.78);

    return {
      adaptiveCanvas,
      invertedAdaptiveCanvas,
      contrastCanvas,
      invertedContrastCanvas,
      detectedDarkBackground,
      tableLinesRemoved,
      previewDataUrl,
    };
  }

  return {
    adaptiveCanvas,
    invertedAdaptiveCanvas,
    contrastCanvas,
    invertedContrastCanvas,
    detectedDarkBackground: false,
    tableLinesRemoved: false,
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

/**
 * Two-stage on-device full-page Turkish registration OCR (light background, NO invert):
 *  - Stage 1: Scans the full resized registration page (PSM.SPARSE_TEXT) to find VIN & Plate.
 *  - Stage 2: If no ISO-valid 17-char VIN is found, locates anchor words (SASE / SASI / VIN / (E))
 *    using Tesseract bbox coordinates, crops that horizontal band automatically, cleans table
 *    grid lines with isolateVinCellBand, and re-reads with strict VIN whitelist (SINGLE_LINE).
 */
export async function runFullPageRegistrationOcr(
  source: HTMLImageElement | HTMLCanvasElement
): Promise<{ vin?: string; plate?: string; previewDataUrl?: string }> {
  const srcW =
    source instanceof HTMLImageElement
      ? source.naturalWidth || source.width
      : source.width;
  const srcH =
    source instanceof HTMLImageElement
      ? source.naturalHeight || source.height
      : source.height;

  if (!srcW || !srcH) return {};

  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const fullCanvas = document.createElement("canvas");
  fullCanvas.width = Math.max(1, Math.round(srcW * scale));
  fullCanvas.height = Math.max(1, Math.round(srcH * scale));
  const fCtx = fullCanvas.getContext("2d");
  if (!fCtx) return {};

  fCtx.fillStyle = "#FFFFFF";
  fCtx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);
  fCtx.drawImage(source, 0, 0, fullCanvas.width, fullCanvas.height);

  // Subtle light-paper grayscale + contrast boost (NO invert)
  const imgData = fCtx.getImageData(0, 0, fullCanvas.width, fullCanvas.height);
  const d = imgData.data;
  let minL = 255;
  let maxL = 0;
  for (let i = 0; i < d.length; i += 16) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    if (lum < minL) minL = lum;
    if (lum > maxL) maxL = lum;
  }
  const span = Math.max(30, maxL - minL);
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const norm = Math.max(0, Math.min(255, Math.round(((lum - minL) / span) * 255)));
    d[i] = norm;
    d[i + 1] = norm;
    d[i + 2] = norm;
  }
  fCtx.putImageData(imgData, 0, 0);

  const { createWorker, PSM } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SPARSE_TEXT,
    });

    const stage1 = await worker.recognize(fullCanvas);
    let best = extractBestVinAndPlate(stage1.data.text, "auto");

    if (best.vin && passesIso3779CheckDigit(best.vin)) {
      return {
        vin: best.vin,
        plate: best.plate,
        previewDataUrl: fullCanvas.toDataURL("image/jpeg", 0.7),
      };
    }

    // Stage 2: Locate anchor word bbox (SASE / SASI / VIN / CHASSIS / (E)) and auto-zoom that line
    const words = (
      stage1.data as unknown as {
        words?: Array<{
          text: string;
          bbox: { x0: number; y0: number; x1: number; y1: number };
        }>;
      }
    ).words ?? [];

    const anchorWord = words.find((w) => {
      const cleaned = w.text
        .toUpperCase()
        .replace(/[İ]/g, "I")
        .replace(/[Ş]/g, "S")
        .replace(/[^A-Z0-9()]/g, "");
      return (
        cleaned.includes("SASE") ||
        cleaned.includes("SASI") ||
        cleaned === "VIN" ||
        cleaned.includes("CHASSIS") ||
        cleaned === "(E)"
      );
    });

    const candidateBoxes: ScanGuideBox[] = [];
    if (anchorWord) {
      const lineH = Math.max(18, anchorWord.bbox.y1 - anchorWord.bbox.y0);
      const cropY = Math.max(0, (anchorWord.bbox.y0 - lineH * 1.1) / fullCanvas.height);
      const cropH = Math.min(1 - cropY, (lineH * 3.4) / fullCanvas.height);
      const cropX = Math.max(0, (anchorWord.bbox.x0 - fullCanvas.width * 0.05) / fullCanvas.width);
      candidateBoxes.push({
        x: cropX,
        y: cropY,
        w: Math.max(0.4, 1 - cropX),
        h: Math.max(0.08, cropH),
      });
    }

    // Also probe horizontal middle bands typical for Turkish registration certificates
    if (!anchorWord) {
      candidateBoxes.push(
        { x: 0.02, y: 0.32, w: 0.96, h: 0.16 },
        { x: 0.02, y: 0.44, w: 0.96, h: 0.16 },
        { x: 0.02, y: 0.56, w: 0.96, h: 0.16 }
      );
    }

    let previewUrl: string | undefined;
    await worker.setParameters({
      tessedit_char_whitelist: VIN_TESSERACT_WHITELIST,
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
    });

    for (const box of candidateBoxes) {
      const { adaptiveCanvas, contrastCanvas, previewDataUrl } =
        buildPreprocessedOcrCanvases(fullCanvas, box, "vin");
      const passA = await worker.recognize(adaptiveCanvas);
      const candA = extractBestVinAndPlate(passA.data.text, "vin");
      if (candA.vin && (!best.vin || candA.vinScore > best.vinScore)) {
        best = { ...best, vin: candA.vin, vinScore: candA.vinScore };
        previewUrl = previewDataUrl;
      }
      if (best.vin && passesIso3779CheckDigit(best.vin)) break;

      const passB = await worker.recognize(contrastCanvas);
      const candB = extractBestVinAndPlate(passB.data.text, "vin");
      if (candB.vin && (!best.vin || candB.vinScore > best.vinScore)) {
        best = { ...best, vin: candB.vin, vinScore: candB.vinScore };
        previewUrl = previewDataUrl;
      }
      if (best.vin && passesIso3779CheckDigit(best.vin)) break;
    }

    return {
      vin: best.vin,
      plate: best.plate,
      previewDataUrl: previewUrl ?? undefined,
    };
  } finally {
    await worker.terminate();
  }
}
