"use client";

/**
 * Compresses an image file in the browser using Canvas and outputs WebP
 * (falling back to JPEG if the browser doesn't support WebP encoding).
 */
export async function compressImageToWebp(
  file: File,
  maxDimension = 1280,
  quality = 0.78
): Promise<File> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Görsel yüklenemedi."));
      image.src = objectUrl;
    });

    const scale = Math.min(
      1,
      maxDimension / Math.max(img.width || 1, img.height || 1)
    );
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return file;
    }

    ctx.drawImage(img, 0, 0, width, height);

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
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressAndUploadEvidence(
  file: File,
  kind: "odometer" | "invoice"
): Promise<string> {
  const compressed = await compressImageToWebp(file);
  const formData = new FormData();
  formData.append("file", compressed);
  formData.append("kind", kind);

  const res = await fetch("/api/uploads", {
    method: "POST",
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Fotoğraf yüklenemedi.");
  }

  return data.url as string;
}
