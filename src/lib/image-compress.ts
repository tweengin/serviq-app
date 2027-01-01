"use client";

const DIRECT_PASSTHROUGH_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_PASSTHROUGH_BYTES = 4.5 * 1024 * 1024;

async function decodeImageSource(
  file: File
): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width || 1,
        height: bitmap.height || 1,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below (e.g. certain iOS HEIC/orientation edge cases)
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Görsel yüklenemedi."));
      image.src = objectUrl;
    });

    return {
      width: img.width || 1,
      height: img.height || 1,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Compresses an image file in the browser using Canvas and outputs WebP
 * (falling back to JPEG if the browser doesn't support WebP encoding,
 * or returning the original JPEG/PNG/WebP if decoding fails and size <= 4.5MB).
 */
export async function compressImageToWebp(
  file: File,
  maxDimension = 1280,
  quality = 0.76
): Promise<File> {
  try {
    const source = await decodeImageSource(file);
    try {
      const scale = Math.min(
        1,
        maxDimension / Math.max(source.width, source.height)
      );
      const width = Math.max(1, Math.round(source.width * scale));
      const height = Math.max(1, Math.round(source.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return file;
      }

      source.draw(ctx, width, height);

      let blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality)
      );
      let outExt = "webp";
      let outMime = "image/webp";

      if (!blob || blob.type !== "image/webp") {
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality)
        );
        outExt = "jpg";
        outMime = "image/jpeg";
      }

      if (!blob) {
        return file;
      }

      const baseName = file.name.replace(/\.[^.]+$/, "") || "kanit";
      return new File([blob], `${baseName}.${outExt}`, { type: outMime });
    } finally {
      source.cleanup();
    }
  } catch (err) {
    const mime = (file.type || "").toLowerCase();
    if (DIRECT_PASSTHROUGH_MIME.has(mime) && file.size <= MAX_PASSTHROUGH_BYTES) {
      return file;
    }
    throw err instanceof Error
      ? err
      : new Error("Görsel tarayıcıda işlenemedi.");
  }
}

export interface ClientOdometerVerification {
  status: "VERIFIED" | "KM_MISMATCH" | "REJECTED" | "UNAVAILABLE";
  rejected: boolean;
  detectedKm: number | null;
  confidence: "high" | "medium" | "low";
  provider: "github" | "openrouter" | "gemini" | "groq" | null;
  reasonTr: string;
}

export interface UploadEvidenceDetailedResult {
  url: string;
  verification: ClientOdometerVerification | null;
}

export async function compressAndUploadEvidenceDetailed(
  file: File,
  kind: "odometer" | "invoice",
  options?: { expectedKm?: number }
): Promise<UploadEvidenceDetailedResult> {
  const compressed = await compressImageToWebp(file);
  const formData = new FormData();
  formData.append("file", compressed);
  formData.append("kind", kind);
  if (
    kind === "odometer" &&
    options?.expectedKm !== undefined &&
    Number.isFinite(options.expectedKm) &&
    options.expectedKm > 0
  ) {
    formData.append("expectedKm", String(Math.round(options.expectedKm)));
  }

  const res = await fetch("/api/uploads", {
    method: "POST",
    body: formData,
  });

  let data: {
    error?: string;
    url?: string;
    verification?: ClientOdometerVerification;
  } = {};
  try {
    data = (await res.json()) as {
      error?: string;
      url?: string;
      verification?: ClientOdometerVerification;
    };
  } catch {
    throw new Error("Fotoğraf yüklenirken sunucu yanıtı okunamadı.");
  }

  if (!res.ok || !data.url) {
    throw new Error(data.error ?? "Fotoğraf yüklenemedi.");
  }

  return {
    url: data.url,
    verification: data.verification ?? null,
  };
}

export async function compressAndUploadEvidence(
  file: File,
  kind: "odometer" | "invoice"
): Promise<string> {
  const result = await compressAndUploadEvidenceDetailed(file, kind);
  return result.url;
}
