import { TR_MOBILE_PHONE_REGEX } from "@/lib/format-validation";

/**
 * Turkish mobile phone normalization and formatting helpers.
 * Accepts strict 11-digit `05XXXXXXXXX` (with optional spaces/dashes) or
 * canonical `+905XXXXXXXXX` (already stored/verified), rejecting letters or invalid prefixes.
 * Safe for both client and server usage.
 */
export function normalizeTrPhone(input: string): string | null {
  const compact = input.trim().replace(/[\s-]+/g, "");

  if (TR_MOBILE_PHONE_REGEX.test(compact)) {
    return `+90${compact.slice(1)}`;
  }

  if (/^\+905\d{9}$/.test(compact)) {
    return compact;
  }

  return null;
}

export function formatTrPhoneDisplay(canonical: string): string {
  const digits = canonical.replace(/\D/g, "");
  const ten = digits.startsWith("90")
    ? digits.slice(2)
    : digits.startsWith("0")
      ? digits.slice(1)
      : digits;
  if (ten.length !== 10) return canonical;
  return `0${ten.slice(0, 3)} ${ten.slice(3, 6)} ${ten.slice(6, 8)} ${ten.slice(8, 10)}`;
}
