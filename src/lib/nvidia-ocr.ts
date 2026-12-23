import { TR_PLATE_REGEX, VIN_ISO_REGEX } from "@/lib/format-validation";
import { extractBestVinAndPlate } from "@/lib/vin-ocr-engine";

export type OcrScanType = "plate" | "vin";

/**
 * Safely extracts text output from an OpenAI-compatible NVIDIA NIM chat completion
 * response (handles plain string content, multimodal text arrays, and tool_calls payloads).
 */
export function extractTextFromNimResponse(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return "";

  const first = choices[0];
  if (!first || typeof first !== "object") return "";
  const message = (first as { message?: unknown }).message;
  if (!message || typeof message !== "object") return "";

  const content = (message as { content?: unknown }).content;
  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    const parts = content
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const text = (item as { text?: unknown }).text;
          if (typeof text === "string") return text;
        }
        return "";
      })
      .filter(Boolean);
    if (parts.length > 0) {
      return parts.join("\n").trim();
    }
  }

  const toolCalls = (message as { tool_calls?: unknown }).tool_calls;
  if (Array.isArray(toolCalls) && toolCalls.length > 0) {
    const extractedParts: string[] = [];
    for (const tc of toolCalls) {
      if (!tc || typeof tc !== "object") continue;
      const fn = (tc as { function?: unknown }).function;
      if (!fn || typeof fn !== "object") continue;
      const rawArgs = (fn as { arguments?: unknown }).arguments;
      if (typeof rawArgs === "string" && rawArgs.trim()) {
        extractedParts.push(rawArgs.trim());
      } else if (rawArgs && typeof rawArgs === "object") {
        extractedParts.push(JSON.stringify(rawArgs));
      }
    }
    if (extractedParts.length > 0) {
      return extractedParts.join("\n").trim();
    }
  }

  return "";
}

/**
 * Safely extracts text output from a Gemini generateContent JSON response.
 */
export function extractTextFromGeminiResponse(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return "";

  const first = candidates[0];
  if (!first || typeof first !== "object") return "";
  const content = (first as { content?: unknown }).content;
  if (!content || typeof content !== "object") return "";

  const parts = (content as { parts?: unknown }).parts;
  if (!Array.isArray(parts) || parts.length === 0) return "";

  return parts
    .map((part) => {
      if (part && typeof part === "object") {
        const text = (part as { text?: unknown }).text;
        if (typeof text === "string") return text;
      }
      return "";
    })
    .filter(Boolean)
    .join("\n")
    .trim();
}

function stripMarkdownFences(rawText: string): string {
  return rawText
    .replace(/```[a-zA-Z0-9_-]*\s*/g, "")
    .replace(/```/g, "")
    .trim();
}

function normalizePlateDigits(segment: string): string {
  return segment
    .replace(/O/g, "0")
    .replace(/Q/g, "0")
    .replace(/I/g, "1")
    .replace(/L/g, "1");
}

function normalizeTurkishPlateCandidate(cleaned: string): string {
  const fromEngine = extractBestVinAndPlate(cleaned, "plate").plate;
  if (fromEngine) return fromEngine;

  let compact = cleaned
    .toUpperCase()
    .replace(/[İ]/g, "I")
    .replace(/[Ş]/g, "S")
    .replace(/[Ğ]/g, "G")
    .replace(/[Ü]/g, "U")
    .replace(/[Ö]/g, "O")
    .replace(/[Ç]/g, "C")
    .replace(/[^A-Z0-9]/g, "");

  if (compact.length >= 7 && compact.startsWith("TR")) {
    const withoutTr = compact.slice(2);
    if (/^[0-9OILQ]{2}[A-Z]{1,3}[0-9OILQ]{2,4}$/.test(withoutTr)) {
      compact = withoutTr;
    }
  }

  const matched = compact.match(/^([0-9OILQ]{2})([A-Z]{1,3})([0-9OILQ]{2,4})$/);
  if (matched) {
    const candidate = `${normalizePlateDigits(matched[1])}${matched[2]}${normalizePlateDigits(matched[3])}`;
    if (TR_PLATE_REGEX.test(candidate)) return candidate;
    return candidate;
  }

  if (compact.length >= 5 && compact.length <= 9 && /\d/.test(compact) && /[A-Z]/.test(compact)) {
    return compact;
  }

  return "";
}

function normalizeVinChars(input: string): string {
  return input
    .toUpperCase()
    .replace(/[İ]/g, "I")
    .replace(/[\s-]+/g, "")
    .replace(/O/g, "0")
    .replace(/Q/g, "0")
    .replace(/I/g, "1")
    .replace(/[^A-Z0-9]/g, "");
}

function normalizeVinCandidate(cleaned: string): string {
  // First normalize common O->0, I->1, Q->0 confusions globally before trying ISO matcher
  const upperLines = cleaned
    .toUpperCase()
    .replace(/[İ]/g, "I")
    .replace(/[Ş]/g, "S")
    .replace(/[Ğ]/g, "G")
    .replace(/[Ü]/g, "U")
    .replace(/[Ö]/g, "O")
    .replace(/[Ç]/g, "C");

  const directIso = extractBestVinAndPlate(upperLines, "vin").vin;
  if (directIso) return directIso;

  // Try line-by-line after replacing O/I/Q -> 0/1/0 and removing separators
  const tokens = upperLines
    .split(/[\r\n,;:|]+/)
    .flatMap((line) => line.trim().split(/\s+/))
    .map((t) => normalizeVinChars(t))
    .filter((t) => t.length >= 10);

  // Also check compact single-line version (e.g. "WVW ZZZ 1KZ AW 123456")
  for (const line of upperLines.split(/\r?\n+/)) {
    const compactLine = normalizeVinChars(
      line.replace(/\b(SASE|SASI|VIN|CHASSIS|NO)\b/g, "")
    );
    if (compactLine.length >= 10) {
      tokens.push(compactLine);
    }
  }

  let bestPartial = "";
  for (const token of tokens) {
    if (token.length === 17 && VIN_ISO_REGEX.test(token)) {
      return token;
    }
    if (token.length > 17) {
      for (let i = 0; i <= token.length - 17; i++) {
        const slice = token.slice(i, i + 17);
        if (VIN_ISO_REGEX.test(slice)) {
          const fromSlice = extractBestVinAndPlate(slice, "vin").vin;
          if (fromSlice) return fromSlice;
          if (!bestPartial) bestPartial = slice;
        }
      }
    }
    if (token.length >= 10 && token.length <= 16) {
      const hasLetters = /[A-Z]/.test(token);
      const hasDigits = /\d/.test(token);
      if (hasLetters && hasDigits && token.length > bestPartial.length) {
        bestPartial = token;
      }
    }
  }

  return bestPartial;
}

/**
 * Cleans and normalizes raw text returned by NVIDIA NIM OCR models into either
 * a Turkish license plate string or a normalized VIN string (may be partial 10-16 chars
 * so the UI can populate the editable input and show the yellow 17-char warning).
 */
export function normalizeNvidiaOcrOutput(
  rawText: string,
  type: OcrScanType
): { value: string; raw: string } {
  const raw = rawText.trim();
  const cleaned = stripMarkdownFences(raw);
  if (!cleaned) return { value: "", raw };

  const value =
    type === "plate"
      ? normalizeTurkishPlateCandidate(cleaned)
      : normalizeVinCandidate(cleaned);

  return { value, raw };
}
