/**
 * Turkish mobile phone normalization and formatting helpers.
 * Safe for both client and server usage.
 */
export function normalizeTrPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let national = "";

  if (digits.length === 10 && digits.startsWith("5")) {
    national = digits;
  } else if (digits.length === 11 && digits.startsWith("05")) {
    national = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith("905")) {
    national = digits.slice(2);
  } else {
    return null;
  }

  return `+90${national}`;
}

export function formatTrPhoneDisplay(canonical: string): string {
  const digits = canonical.replace(/\D/g, "");
  const ten = digits.startsWith("90") ? digits.slice(2) : digits;
  if (ten.length !== 10) return canonical;
  return `0${ten.slice(0, 3)} ${ten.slice(3, 6)} ${ten.slice(6, 8)} ${ten.slice(8, 10)}`;
}
