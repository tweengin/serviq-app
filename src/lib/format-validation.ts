/**
 * Strict client + server safe input sanitization & validation helpers.
 * Do NOT import `server-only` here.
 */

export const VIN_ISO_REGEX = /^[A-HJ-NPR-Z0-9]{17}$/;
export const TR_PLATE_REGEX = /^(0[1-9]|[1-7][0-9]|8[01])[A-Z]{1,3}\d{2,4}$/;
export const TR_MOBILE_PHONE_REGEX = /^05\d{9}$/;
export const EMAIL_STRICT_REGEX = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

export function normalizeVinInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 17);
}

export function hasForbiddenVinChars(raw: string): boolean {
  return /[IOQ]/i.test(raw);
}

export function isValidIsoVin(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]+/g, "");
  return VIN_ISO_REGEX.test(cleaned);
}

export function sanitizePlateInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 9);
}

export function isValidTrPlate(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]+/g, "");
  return TR_PLATE_REGEX.test(cleaned);
}

export function sanitizeTrMobileDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 12 && digits.startsWith("905")) {
    return `0${digits.slice(2, 12)}`;
  }
  return digits.slice(0, 11);
}

export function formatTrMobileInput(raw: string): string {
  const d = sanitizeTrMobileDigits(raw);
  if (d.length <= 4) return d;
  if (d.length <= 7) return `${d.slice(0, 4)} ${d.slice(4)}`;
  if (d.length <= 9) return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9, 11)}`;
}

export function isValidTrMobilePhone(raw: string): boolean {
  const compact = raw.trim().replace(/[\s-]/g, "");
  return TR_MOBILE_PHONE_REGEX.test(compact);
}

export function toWhatsAppTrNumber(raw: string): string | null {
  const compact = raw.trim().replace(/[\s-]/g, "");
  if (!TR_MOBILE_PHONE_REGEX.test(compact)) return null;
  return `90${compact.slice(1)}`;
}

export function isValidStrictEmail(raw: string): boolean {
  return EMAIL_STRICT_REGEX.test(raw.trim());
}
