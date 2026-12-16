export {
  VIN_ISO_REGEX,
  TR_PLATE_REGEX,
  TR_MOBILE_PHONE_REGEX,
  EMAIL_STRICT_REGEX,
  normalizeVinInput,
  hasForbiddenVinChars,
  isValidIsoVin,
  sanitizePlateInput,
  isValidTrPlate,
  sanitizeTrMobileDigits,
  formatTrMobileInput,
  isValidTrMobilePhone,
  toWhatsAppTrNumber,
  isValidStrictEmail,
} from "@/lib/format-validation";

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
