import "server-only";

export type OdometerVerificationStatus =
  | "VERIFIED"
  | "KM_MISMATCH"
  | "REJECTED"
  | "UNAVAILABLE";

export type VisionProvider = "github" | "openrouter" | "gemini" | "groq";

export interface OdometerVerificationResult {
  status: OdometerVerificationStatus;
  rejected: boolean;
  isDashboardCluster: boolean | null;
  isPaperOrFake: boolean | null;
  detectedKm: number | null;
  confidence: "high" | "medium" | "low";
  provider: VisionProvider | null;
  reasonTr: string;
}

interface ParsedVisionPayload {
  isDashboardCluster: boolean;
  isPaperOrFake: boolean;
  detectedKm: number | null;
  confidence: "high" | "medium" | "low";
  reasonTr: string;
}

const GITHUB_TIMEOUT_MS = 6_500;
const OPENROUTER_TIMEOUT_MS = 6_000;
const GEMINI_TIMEOUT_MS = 7_500;
const GROQ_TIMEOUT_MS = 7_500;

const SYSTEM_PROMPT = [
  "Sen bir araç kilometre kadranı (odometer / gösterge paneli) doğrulama uzmanısın.",
  "Gönderilen fotoğrafı dikkatlice incele ve YALNIZCA geçerli bir JSON nesnesi döndür.",
  "Kurallar:",
  "1) isDashboardCluster: Fotoğraf gerçek bir otomobil/araç gösterge paneli (dijital veya analog hız/devir/KM ekranı) ise true, aksi halde (insan, bacak, el, masa, duvar, araç dışı, direksiyon arkası boşluk vb.) false.",
  "2) isPaperOrFake: Fotoğraf kağıda/deftere/etikete yazılmış sayı, başka bir telefon/bilgisayar ekranının çekilmiş görüntüsü veya alakasız/sahte bir görsel ise true, doğrudan gerçek araç kadranı ise false.",
  "3) detectedKm: Eğer gerçek kadran ise toplam araç kilometresini (trip/günlük sayaç değil, toplam ODO km) tam sayı olarak yaz; net okunamıyorsa veya kadran değilse null yaz.",
  "4) confidence: 'high' | 'medium' | 'low'.",
  "5) reasonTr: Çok kısa (en fazla 1 cümle) Türkçe açıklama.",
  'Çıktı formatı: {"isDashboardCluster": boolean, "isPaperOrFake": boolean, "detectedKm": number | null, "confidence": "high" | "medium" | "low", "reasonTr": "..."}',
].join("\n");

const USER_PROMPT =
  "Bu fotoğraf gerçek bir araç KM kadranı mı, yoksa kağıt/ekran/alakasız bir görsel mi? Toplam KM değerini oku ve yalnızca JSON döndür.";

function parseVisionJson(rawText: string): ParsedVisionPayload | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const jsonMatch = /\{[\s\S]*\}/.exec(cleaned);
  if (!jsonMatch) return null;

  try {
    const obj = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
    const isDashboardCluster =
      typeof obj.isDashboardCluster === "boolean"
        ? obj.isDashboardCluster
        : null;
    const isPaperOrFake =
      typeof obj.isPaperOrFake === "boolean" ? obj.isPaperOrFake : false;

    if (isDashboardCluster === null) return null;

    let detectedKm: number | null = null;
    if (typeof obj.detectedKm === "number" && Number.isFinite(obj.detectedKm)) {
      const rounded = Math.round(obj.detectedKm);
      if (rounded >= 0 && rounded <= 2_500_000) detectedKm = rounded;
    } else if (typeof obj.detectedKm === "string") {
      const digits = obj.detectedKm.replace(/[^\d]/g, "");
      if (digits.length > 0) {
        const parsedNum = Number(digits);
        if (Number.isFinite(parsedNum) && parsedNum >= 0 && parsedNum <= 2_500_000) {
          detectedKm = Math.round(parsedNum);
        }
      }
    }

    const rawConf = String(obj.confidence ?? "medium").toLowerCase();
    const confidence: "high" | "medium" | "low" =
      rawConf === "high" || rawConf === "low" ? rawConf : "medium";

    const reasonTr =
      typeof obj.reasonTr === "string" && obj.reasonTr.trim()
        ? obj.reasonTr.trim().slice(0, 220)
        : isDashboardCluster && !isPaperOrFake
          ? "Gerçek araç kadranı algılandı."
          : "Görsel gerçek bir araç kadranı olarak doğrulanamadı.";

    return {
      isDashboardCluster,
      isPaperOrFake,
      detectedKm,
      confidence,
      reasonTr,
    };
  } catch {
    return null;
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

async function callGemini(
  apiKey: string,
  base64: string,
  mimeType: string
): Promise<ParsedVisionPayload | null> {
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
    GEMINI_TIMEOUT_MS
  );

  if (!res.ok) {
    console.warn(`[odometer-vision] gemini HTTP ${res.status}`);
    return null;
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? "")
    .join("")
    .trim();
  return text ? parseVisionJson(text) : null;
}

async function callOpenAiCompatibleVision(params: {
  name: VisionProvider;
  endpoint: string;
  apiKey: string;
  model: string;
  dataUrl: string;
  timeoutMs: number;
  extraHeaders?: Record<string, string>;
}): Promise<ParsedVisionPayload | null> {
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
        max_tokens: 256,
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
    params.timeoutMs
  );

  if (!res.ok) {
    console.warn(`[odometer-vision] ${params.name} HTTP ${res.status}`);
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
  return text ? parseVisionJson(text) : null;
}

function finalizeResult(
  payload: ParsedVisionPayload,
  provider: VisionProvider,
  expectedKm?: number
): OdometerVerificationResult {
  // Reject ONLY when Vision clearly identifies non-dashboard or paper/fake image
  if (!payload.isDashboardCluster || payload.isPaperOrFake) {
    return {
      status: "REJECTED",
      rejected: true,
      isDashboardCluster: payload.isDashboardCluster,
      isPaperOrFake: payload.isPaperOrFake,
      detectedKm: null,
      confidence: payload.confidence,
      provider,
      reasonTr: payload.isPaperOrFake
        ? "Kağıt, ekran görüntüsü veya sahte gösterge tespit edildi. Lütfen doğrudan araç kadranını çekin."
        : payload.reasonTr ||
          "Görsel gerçek bir araç KM kadranı olarak doğrulanamadı.",
    };
  }

  const hasComparableKm =
    payload.detectedKm !== null &&
    expectedKm !== undefined &&
    Number.isFinite(expectedKm) &&
    expectedKm > 0 &&
    payload.confidence !== "low";

  if (hasComparableKm) {
    const tolerance = Math.max(500, Math.round(expectedKm * 0.05));
    const diff = Math.abs(payload.detectedKm! - expectedKm);
    if (diff > tolerance) {
      return {
        status: "KM_MISMATCH",
        rejected: false,
        isDashboardCluster: true,
        isPaperOrFake: false,
        detectedKm: payload.detectedKm,
        confidence: payload.confidence,
        provider,
        reasonTr: `Kadran fotoğrafında ${payload.detectedKm!.toLocaleString(
          "tr-TR"
        )} km okundu, girdiğiniz değer ${Math.round(expectedKm).toLocaleString(
          "tr-TR"
        )} km.`,
      };
    }
  }

  return {
    status: "VERIFIED",
    rejected: false,
    isDashboardCluster: true,
    isPaperOrFake: false,
    detectedKm: payload.detectedKm,
    confidence: payload.confidence,
    provider,
    reasonTr:
      payload.detectedKm !== null
        ? `Kadran doğrulandı (${payload.detectedKm.toLocaleString("tr-TR")} km).`
        : "Kadran doğrulandı.",
  };
}

export async function verifyOdometerPhoto(
  buffer: Buffer,
  mimeType: string,
  expectedKm?: number
): Promise<OdometerVerificationResult> {
  const base64 = buffer.toString("base64");
  const dataUrl = `data:${mimeType};base64,${base64}`;

  // 1) Primary (free daily tier): GitHub Models (gpt-4o-mini vision)
  const githubToken = process.env.GITHUB_MODELS_TOKEN?.trim();
  if (githubToken) {
    try {
      const parsed = await callOpenAiCompatibleVision({
        name: "github",
        endpoint: "https://models.github.ai/inference/chat/completions",
        apiKey: githubToken,
        model: process.env.GITHUB_VISION_MODEL?.trim() || "openai/gpt-4o-mini",
        dataUrl,
        timeoutMs: GITHUB_TIMEOUT_MS,
        extraHeaders: {
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
      });
      if (parsed) return finalizeResult(parsed, "github", expectedKm);
    } catch (err) {
      console.warn(
        "[odometer-vision] github error:",
        err instanceof Error ? err.message : err
      );
    }
  }

  // 2) Optional future switch ($5 balance): OpenRouter (gemini-2.5-flash-lite)
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey) {
    try {
      const parsed = await callOpenAiCompatibleVision({
        name: "openrouter",
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: openRouterKey,
        model:
          process.env.OPENROUTER_VISION_MODEL?.trim() ||
          "google/gemini-2.5-flash-lite",
        dataUrl,
        timeoutMs: OPENROUTER_TIMEOUT_MS,
        extraHeaders: {
          "HTTP-Referer":
            process.env.NEXT_PUBLIC_APP_URL?.trim() ||
            "https://serviq-app.vercel.app",
          "X-Title": "SERVIQ",
        },
      });
      if (parsed) return finalizeResult(parsed, "openrouter", expectedKm);
    } catch (err) {
      console.warn(
        "[odometer-vision] openrouter error:",
        err instanceof Error ? err.message : err
      );
    }
  }

  // 3) Optional fallback: Gemini API
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const parsed = await callGemini(geminiKey, base64, mimeType);
      if (parsed) return finalizeResult(parsed, "gemini", expectedKm);
    } catch (err) {
      console.warn(
        "[odometer-vision] gemini error:",
        err instanceof Error ? err.message : err
      );
    }
  }

  // 4) Optional fallback: Groq Vision
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    try {
      const parsed = await callOpenAiCompatibleVision({
        name: "groq",
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: groqKey,
        model:
          process.env.GROQ_VISION_MODEL?.trim() ||
          "meta-llama/llama-4-scout-17b-16e-instruct",
        dataUrl,
        timeoutMs: GROQ_TIMEOUT_MS,
      });
      if (parsed) return finalizeResult(parsed, "groq", expectedKm);
    } catch (err) {
      console.warn(
        "[odometer-vision] groq error:",
        err instanceof Error ? err.message : err
      );
    }
  }

  return {
    status: "UNAVAILABLE",
    rejected: false,
    isDashboardCluster: null,
    isPaperOrFake: null,
    detectedKm: null,
    confidence: "low",
    provider: null,
    reasonTr: "Otomatik kadran analizi şu an yanıt vermedi.",
  };
}
