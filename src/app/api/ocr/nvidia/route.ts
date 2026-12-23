import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { detectImageMagicBytes } from "@/lib/image-magic";
import {
  extractTextFromGeminiResponse,
  extractTextFromNimResponse,
  normalizeNvidiaOcrOutput,
  type OcrScanType,
} from "@/lib/nvidia-ocr";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MAX_OCR_IMAGE_BYTES = 4 * 1024 * 1024; // Safe ceiling under Vercel 4.5 MB limit
const NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const DEFAULT_NVIDIA_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const NVIDIA_TIMEOUT_MS = 9_000;
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 9_000;

type ProviderAttemptResult =
  | { ok: true; value: string; raw: string; source: "nvidia" | "gemini" }
  | {
      ok: false;
      source: "nvidia" | "gemini";
      status: number;
      reasonCode: string;
      raw?: string;
      error: string;
    };

function parseScanType(raw: unknown): OcrScanType | null {
  if (raw === "plate" || raw === "vin") return raw;
  return null;
}

function buildPrompts(type: OcrScanType): {
  systemPrompt: string;
  userPrompt: string;
} {
  if (type === "plate") {
    return {
      systemPrompt:
        "Sen bir Türkiye araç plaka OCR motorusun. Yalnızca görseldeki Türkiye plaka metnini boşluksuz, tiresiz ve büyük harflerle döndür (örnek: 39AB123 veya 34ABC1234). Ek açıklama, noktalama veya TR ülke kodu yazma. Okunamıyorsa boş döndür.",
      userPrompt:
        "Bu görseldeki Türkiye araç plakasını yalnızca temiz metin olarak çıkar (örn. 34ABC1234).",
    };
  }

  return {
    systemPrompt:
      "Sen bir araç ruhsatı ve şase (VIN) OCR motorusun. Görseldeki 17 haneli Şase (VIN) numarasını çıkar. Sık karışan O harfini 0, I harfini 1, Q harfini 0 olarak düzelt. Boşluk ve tire ekleme. Yalnızca şase numarasını döndür, başka açıklama yazma. Okunamıyorsa boş döndür.",
    userPrompt:
      "Bu görseldeki 17 haneli Şase (VIN) numarasını yalnızca temiz alfanümerik metin olarak çıkar.",
  };
}

function decodeBase64Image(input: string): Buffer | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const base64Payload = trimmed.includes(",")
    ? trimmed.slice(trimmed.indexOf(",") + 1).trim()
    : trimmed;
  if (!base64Payload || !/^[A-Za-z0-9+/=\s]+$/.test(base64Payload)) {
    return null;
  }
  try {
    const buf = Buffer.from(base64Payload, "base64");
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

async function parseIncomingRequest(
  request: Request
): Promise<
  | { ok: true; type: OcrScanType; buffer: Buffer }
  | { ok: false; status: number; error: string }
> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  let rawType: unknown = null;
  let buffer: Buffer | null = null;

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return {
        ok: false,
        status: 400,
        error: "Form verisi okunamadı.",
      };
    }

    rawType = formData.get("type");
    const fileField = formData.get("file") ?? formData.get("image");
    if (fileField instanceof File) {
      if (fileField.size === 0 || fileField.size > MAX_OCR_IMAGE_BYTES) {
        return {
          ok: false,
          status: 400,
          error: "Görsel boyutu 0 ile 4 MB arasında olmalıdır.",
        };
      }
      buffer = Buffer.from(await fileField.arrayBuffer());
    } else if (typeof fileField === "string") {
      buffer = decodeBase64Image(fileField);
    }
  } else {
    let json: Record<string, unknown>;
    try {
      json = (await request.json()) as Record<string, unknown>;
    } catch {
      return {
        ok: false,
        status: 400,
        error: "Geçersiz JSON isteği.",
      };
    }

    rawType = json.type;
    const rawImage =
      (typeof json.imageBase64 === "string" && json.imageBase64) ||
      (typeof json.image === "string" && json.image) ||
      (typeof json.dataUrl === "string" && json.dataUrl) ||
      "";
    buffer = decodeBase64Image(rawImage);
  }

  const type = parseScanType(rawType);
  if (!type) {
    return {
      ok: false,
      status: 400,
      error: "Geçersiz okuma türü. 'plate' veya 'vin' olmalıdır.",
    };
  }

  if (!buffer || buffer.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Görsel verisi eksik veya geçersiz base64 formatında.",
    };
  }

  if (buffer.length > MAX_OCR_IMAGE_BYTES) {
    return {
      ok: false,
      status: 400,
      error: "Görsel boyutu en fazla 4 MB olabilir.",
    };
  }

  return { ok: true, type, buffer };
}

async function callNvidiaNim(params: {
  apiKey: string;
  model: string;
  dataUrl: string;
  systemPrompt: string;
  userPrompt: string;
  includeSystemRole: boolean;
}): Promise<Response> {
  const messages = params.includeSystemRole
    ? [
        { role: "system", content: params.systemPrompt },
        {
          role: "user",
          content: [
            { type: "text", text: params.userPrompt },
            { type: "image_url", image_url: { url: params.dataUrl } },
          ],
        },
      ]
    : [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `${params.systemPrompt}\n\n${params.userPrompt}`,
            },
            { type: "image_url", image_url: { url: params.dataUrl } },
          ],
        },
      ];

  return fetch(NVIDIA_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      model: params.model,
      messages,
      temperature: 0,
      max_tokens: 128,
      stream: false,
    }),
    signal: AbortSignal.timeout(NVIDIA_TIMEOUT_MS),
  });
}

async function tryNvidiaProvider(params: {
  apiKey: string;
  model: string;
  dataUrl: string;
  systemPrompt: string;
  userPrompt: string;
  type: OcrScanType;
}): Promise<ProviderAttemptResult> {
  try {
    let upstream = await callNvidiaNim({
      apiKey: params.apiKey,
      model: params.model,
      dataUrl: params.dataUrl,
      systemPrompt: params.systemPrompt,
      userPrompt: params.userPrompt,
      includeSystemRole: true,
    });

    // Some vision/parse models reject a separate "system" role message; retry once merged into "user".
    if (upstream.status === 400 || upstream.status === 422) {
      const errPreview = await upstream.text().catch(() => "");
      if (/system/i.test(errPreview)) {
        upstream = await callNvidiaNim({
          apiKey: params.apiKey,
          model: params.model,
          dataUrl: params.dataUrl,
          systemPrompt: params.systemPrompt,
          userPrompt: params.userPrompt,
          includeSystemRole: false,
        });
      } else {
        return {
          ok: false,
          source: "nvidia",
          status: 502,
          reasonCode: `NVIDIA ${upstream.status}`,
          error: `NVIDIA NIM istek hatası (${upstream.status}).`,
        };
      }
    }

    if (!upstream.ok) {
      return {
        ok: false,
        source: "nvidia",
        status: upstream.status === 429 ? 429 : 502,
        reasonCode: `NVIDIA ${upstream.status}`,
        error:
          upstream.status === 429
            ? "NVIDIA NIM kota sınırına ulaşıldı."
            : `NVIDIA NIM yanıt vermedi (${upstream.status}).`,
      };
    }

    const nimJson = (await upstream.json()) as unknown;
    const rawText = extractTextFromNimResponse(nimJson);
    const { value, raw } = normalizeNvidiaOcrOutput(rawText, params.type);

    if (!value) {
      return {
        ok: false,
        source: "nvidia",
        status: 200,
        reasonCode: "NVIDIA Boş Yanıt",
        raw,
        error: "NVIDIA NIM geçerli metin çıkaramadı.",
      };
    }

    return { ok: true, value, raw, source: "nvidia" };
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    return {
      ok: false,
      source: "nvidia",
      status: isTimeout ? 504 : 502,
      reasonCode: isTimeout ? "NVIDIA Timeout" : "NVIDIA Bağlantı",
      error: isTimeout
        ? "NVIDIA NIM zaman aşımına uğradı."
        : "NVIDIA NIM bağlantısı kurulamadı.",
    };
  }
}

async function tryGeminiProvider(params: {
  apiKey: string;
  model: string;
  mimeType: string;
  base64: string;
  systemPrompt: string;
  userPrompt: string;
  type: OcrScanType;
}): Promise<ProviderAttemptResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent`;

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": params.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: params.systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [
              { text: params.userPrompt },
              {
                inlineData: {
                  mimeType: params.mimeType,
                  data: params.base64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 64,
        },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    });

    if (!upstream.ok) {
      return {
        ok: false,
        source: "gemini",
        status: upstream.status === 429 ? 429 : 502,
        reasonCode: `Gemini ${upstream.status}`,
        error:
          upstream.status === 429
            ? "Gemini API kota sınırına ulaşıldı."
            : `Gemini API yanıt vermedi (${upstream.status}).`,
      };
    }

    const geminiJson = (await upstream.json()) as unknown;
    const rawText = extractTextFromGeminiResponse(geminiJson);
    const { value, raw } = normalizeNvidiaOcrOutput(rawText, params.type);

    if (!value) {
      return {
        ok: false,
        source: "gemini",
        status: 200,
        reasonCode: "Gemini Boş Yanıt",
        raw,
        error: "Gemini API geçerli metin çıkaramadı.",
      };
    }

    return { ok: true, value, raw, source: "gemini" };
  } catch (err) {
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    return {
      ok: false,
      source: "gemini",
      status: isTimeout ? 504 : 502,
      reasonCode: isTimeout ? "Gemini Timeout" : "Gemini Bağlantı",
      error: isTimeout
        ? "Gemini API zaman aşımına uğradı."
        : "Gemini API bağlantısı kurulamadı.",
    };
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { success: false, error: "Oturum gerekli." },
      { status: 401 }
    );
  }
  if (
    user.role !== UserRole.SERVICE_ADMIN &&
    user.role !== UserRole.PLATFORM_ADMIN
  ) {
    return NextResponse.json(
      { success: false, error: "Bu işlem için servis yetkisi gerekir." },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(request, {
    bucket: "ocr:nvidia",
    limit: 25,
    windowMs: 60_000,
    userId: user.id,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  const parsed = await parseIncomingRequest(request);
  if (!parsed.ok) {
    return NextResponse.json(
      { success: false, error: parsed.error },
      { status: parsed.status }
    );
  }

  const detected = detectImageMagicBytes(parsed.buffer);
  if (!detected) {
    return NextResponse.json(
      {
        success: false,
        error: "Yalnızca JPEG, PNG veya WebP görselleri desteklenir.",
      },
      { status: 400 }
    );
  }

  const nvidiaApiKey = process.env.NVIDIA_API_KEY?.trim();
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();

  if (!nvidiaApiKey && !geminiApiKey) {
    return NextResponse.json(
      {
        success: false,
        fallback: true,
        source: "nvidia",
        reasonCode: "API Anahtarı Yok",
        error: "NVIDIA_API_KEY ve GEMINI_API_KEY tanımlı değil.",
      },
      { status: 503 }
    );
  }

  const base64 = parsed.buffer.toString("base64");
  const dataUrl = `data:${detected.canonicalMime};base64,${base64}`;
  const { systemPrompt, userPrompt } = buildPrompts(parsed.type);

  const failures: Array<Extract<ProviderAttemptResult, { ok: false }>> = [];

  // 1. Primary: NVIDIA NIM
  if (nvidiaApiKey) {
    const nvidiaModel =
      process.env.NVIDIA_OCR_MODEL?.trim() || DEFAULT_NVIDIA_MODEL;
    const nvidiaResult = await tryNvidiaProvider({
      apiKey: nvidiaApiKey,
      model: nvidiaModel,
      dataUrl,
      systemPrompt,
      userPrompt,
      type: parsed.type,
    });
    if (nvidiaResult.ok) {
      return NextResponse.json({
        success: true,
        value: nvidiaResult.value,
        raw: nvidiaResult.raw,
        source: nvidiaResult.source,
      });
    }
    failures.push(nvidiaResult);
  }

  // 2. Secondary fallback: Gemini Flash Vision
  if (geminiApiKey) {
    const geminiModel =
      process.env.GEMINI_OCR_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
    const geminiResult = await tryGeminiProvider({
      apiKey: geminiApiKey,
      model: geminiModel,
      mimeType: detected.canonicalMime,
      base64,
      systemPrompt,
      userPrompt,
      type: parsed.type,
    });
    if (geminiResult.ok) {
      return NextResponse.json({
        success: true,
        value: geminiResult.value,
        raw: geminiResult.raw,
        source: geminiResult.source,
      });
    }
    failures.push(geminiResult);
  }

  const lastFailure = failures[failures.length - 1];
  const reasonCode = failures.map((f) => f.reasonCode).join(" / ");

  // 3. Signal client to fall back to on-device Tesseract.js
  return NextResponse.json(
    {
      success: false,
      fallback: true,
      value: "",
      raw: lastFailure?.raw ?? "",
      source: lastFailure?.source ?? "nvidia",
      reasonCode: reasonCode || "Bulut OCR Hatası",
      error: lastFailure?.error ?? "Bulut OCR yanıt vermedi.",
    },
    { status: lastFailure?.status ?? 502 }
  );
}
