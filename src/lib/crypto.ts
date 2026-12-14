import "server-only";

export {
  normalizeVin,
  normalizePlate,
  encryptSensitive,
  decryptSensitive,
  computeHmacHash,
  prepareVehicleIdentifiers,
  maskPlateForOwner,
  maskVinForOwner,
  type PreparedVehicleIdentifiers,
} from "./crypto-core";
