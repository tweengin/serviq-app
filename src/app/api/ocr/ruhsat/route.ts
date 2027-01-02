import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { TR_PLATE_REGEX, VIN_ISO_REGEX } from "@/lib/format-validation";
import { detectImageMagicBytes } from "@/lib/image-magic";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

const MAX_RUHSAT_BYTES = 4 * 1024 * 1024;
const PROVIDER_TIMEOUT_MS = 6_000;

const SYSTEM_PROMPT = [
  "Sen bir Türkiye araç tescil belgesi (ruhsat) okuyucususun.",
  "Görseldeki teknik bilgi sayfasından (E) Şase / VIN numarasını (tam 17 hane) ve Plaka numarasını bul.",
  "Kurallar:",
  "- VIN içindeki O->0, I->1, Q->0 dönüşümünü yap; boşluk ve tire koyma. Tam 17 hane değilse null döndür.",
  "- Plakayı boşluksuz, tiresiz büyük harfle yaz (örn. 34ABC1234). Bulunamıyorsa null döndür.",
  "- Motor numarası, ağırlık, tarih veya belge seri numarasını VIN ile karıştırma.",
  '- YALNIZCA geçerli JSON döndür: {"vin": string | null, "plate": string | null}',
].join("\n");

const USER_PROMPT =
  "Bu ruhsat görselinden 17 haneli Şase (VIN) numarasını ve Plakayı çıkar. Yalnızca JSON döndür.";

function normalizeVin(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/I/g, "1")
    .replace(/[OQ]/g, "0");
  return VIN_ISO_REGEX.test(cleaned) ? cleaned : null;
}

function normalizePlate(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return TR_PLATE_REGEX.test(cleaned) ? cleaned : null;
}

function parseJsonResult(rawText: string): { vin: string | null; plate: string | null } {
  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const match = /\{[\s\S]*\}/.exec(stripped);
  if (!match) return { vin: null, plate: null };
  try {
    const obj = JSON.parse(match[0]) as Record<string, unknown>;
    return {
      vin: normalizeVin(obj.vin),
      plate: normalizePlate(obj.plate),
    };
  } catch {
    return { vin: null, plate: null };
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAiCompatible(params: {
  name: string;
  endpoint: string;
  apiKey: string;
  model: string;
  dataUrl: string;
  extraHeaders?: Record<string, string>;
}): Promise<{ vin: string | null; plate: string | null } | null> {
  const res = await fetchWithTimeout(
    params.endpoint,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
        ...(params.extraHeaders ?? {}),
      },
      body: JSON.stringify({
        model: params.model,
        temperature: 0,
        max_tokens: 180,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: USER_PROMPT },
              { type: "image_url", image_url: { url: params.dataUrl } },
            ],
          },
        ],
      }),
    },
    PROVIDER_TIMEOUT_MS
  );
  if (!res.ok) {
    console.warn(`[ruhsat-ocr] ${params.name} HTTP ${res.status}`);
    return null;
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((c) => c.text ?? "").join("")
    : typeof content === "string"
      ? content
      : "";
  return text ? parseJsonResult(text) : null;
}

async function callGemini(
  apiKey: string,
  base64: string,
  mimeType: string
): Promise<{ vin: string | null; plate: string | null } | null> {
  const model = process.env.GEMINI_VISION_MODEL?.trim() || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetchWithTimeout(
    endpoint,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [
          {
            role: "user",
            parts: [
              { text: USER_PROMPT },
              { inlineData: { mimeType, data: base64 } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    },
    PROVIDER_TIMEOUT_MS
  );
  if (!res.ok) {
    console.warn(`[ruhsat-ocr] gemini HTTP ${res.status}`);
    return null;
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();
  return text ? parseJsonResult(text) : null;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (
    user.role !== UserRole.SERVICE_ADMIN &&
    user.role !== UserRole.PLATFORM_ADMIN
  ) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const rl = checkRateLimit(request, {
    bucket: "ocr:ruhsat",
    limit: 25,
    windowMs: 60_000,
    userId: user.id,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  let buffer: Buffer | null = null;
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (file instanceof File) {
        if (file.size <= 0 || file.size > MAX_RUHSAT_BYTES) {
          return NextResponse.json(
            { error: "Görsel boyutu en fazla 4 MB olabilir." },
            { status: 400 }
          );
        }
        buffer = Buffer.from(await file.arrayBuffer());
      }
    } else {
      const json = (await request.json()) as { dataUrl?: string; image?: string };
      const raw = (json.dataUrl ?? json.image ?? "").trim();
      const b64 = raw.includes(",") ? raw.slice(raw.indexOf(",") + 1).trim() : raw;
      if (b64 && /^[A-Za-z0-9+/=\s]+$/.test(b64)) {
        buffer = Buffer.from(b64, "base64");
      }
    }
  } catch {
    return NextResponse.json({ error: "Görsel verisi okunamadı." }, { status: 400 });
  }

  if (!buffer || buffer.length <= 0 || buffer.length > MAX_RUHSAT_BYTES) {
    return NextResponse.json(
      { error: "Geçerli bir görsel gönderilmelidir." },
      { status: 400 }
    );
  }

  const detected = detectImageMagicBytes(buffer);
  if (!detected) {
    return NextResponse.json(
      { error: "Görsel JPEG, PNG veya WebP formatında olmalıdır." },
      { status: 400 }
    );
  }

  // Strictly RAM-only processing — never persists registration photos to DB or disk
  const base64 = buffer.toString("base64");
  const dataUrl = `data:${detected.canonicalMime};base64,${base64}`;

  const tryProviders: Array<() => Promise<{ vin: string | null; plate: string | null } | null>> = [];

  const githubToken = process.env.GITHUB_MODELS_TOKEN?.trim();
  if (githubToken) {
    tryProviders.push(() =>
      callOpenAiCompatible({
        name: "github",
        endpoint: "https://models.github.ai/inference/chat/completions",
        apiKey: githubToken,
        model: process.env.GITHUB_VISION_MODEL?.trim() || "openai/gpt-4o-mini",
        dataUrl,
        extraHeaders: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      })
    );
  }

  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey) {
    tryProviders.push(() =>
      callOpenAiCompatible({
        name: "openrouter",
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: openRouterKey,
        model:
          process.env.OPENROUTER_VISION_MODEL?.trim() ||
          "google/gemini-2.5-flash-lite",
        dataUrl,
        extraHeaders: {
          "HTTP-Referer":
            process.env.NEXT_PUBLIC_APP_URL?.trim() ||
            "https://serviq.92.119.78.115.sslip.io",
          "X-Title": "SERVIQ",
        },
      })
    );
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    tryProviders.push(() => callGemini(geminiKey, base64, detected.canonicalMime));
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    tryProviders.push(() =>
      callOpenAiCompatible({
        name: "groq",
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: groqKey,
        model:
          process.env.GROQ_VISION_MODEL?.trim() ||
          "meta-llama/llama-4-scout-17b-16e-instruct",
        dataUrl,
      })
    );
  }

  for (const runProvider of tryProviders) {
    try {
      const parsed = await runProvider();
      if (parsed && (parsed.vin || parsed.plate)) {
        return NextResponse.json({
          ok: true,
          vin: parsed.vin,
          plate: parsed.plate,
        });
      }
    } catch (err) {
      console.warn(
        "[ruhsat-ocr] provider failed:",
        err instanceof Error ? err.message : err
      );
    }
  }

  // Silent fallback signal — client seamlessly runs on-device full-page OCR without exposing quota/API details
  return NextResponse.json({
    ok: false,
    vin: null,
    plate: null,
    fallback: true,
  });
}
