export const VIN_ISO_REGEX = /^[A-HJ-NPR-Z0-9]{17}$/;

export function isValidIsoVin(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return VIN_ISO_REGEX.test(cleaned);
}

export const FUEL_TYPE_OPTIONS = [
  { value: "BENZIN", label: "Benzin" },
  { value: "DIZEL", label: "Dizel" },
  { value: "LPG", label: "Benzin / LPG" },
  { value: "HIBRIT", label: "Hibrit" },
  { value: "ELEKTRIK", label: "Elektrik" },
] as const;

export type FuelTypeCode = (typeof FUEL_TYPE_OPTIONS)[number]["value"];

export const FUEL_TYPE_LABELS: Record<FuelTypeCode, string> = {
  BENZIN: "Benzin",
  DIZEL: "Dizel",
  LPG: "Benzin / LPG",
  HIBRIT: "Hibrit",
  ELEKTRIK: "Elektrik",
};
