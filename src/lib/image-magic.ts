export const MAX_EVIDENCE_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface DetectedImageType {
  ext: "jpg" | "png" | "webp";
  canonicalMime: "image/jpeg" | "image/png" | "image/webp";
}

/**
 * Validates actual file header magic bytes (NEVER trusts client-supplied Content-Type).
 * Supports strictly JPEG, PNG, and WebP.
 */
export function detectImageMagicBytes(
  buffer: Uint8Array
): DetectedImageType | null {
  if (!buffer || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", canonicalMime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", canonicalMime: "image/png" };
  }

  // WebP: RIFF....WEBP
  const isRiff =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46;
  const isWebp =
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  if (isRiff && isWebp) {
    return { ext: "webp", canonicalMime: "image/webp" };
  }

  return null;
}
