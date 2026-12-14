import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

const AES_ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;
const PAYLOAD_VERSION = "v1";

function readHexKey(envName: "SERVIQ_ENCRYPTION_KEY" | "SERVIQ_HMAC_SECRET"): Buffer {
  const raw = process.env[envName];
  if (!raw || !/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error(`${envName} must be set as a 64-character hex string (32 bytes).`);
  }
  const buf = Buffer.from(raw, "hex");
  if (buf.length !== KEY_BYTES) {
    throw new Error(`${envName} decoded length must be 32 bytes.`);
  }
  return buf;
}

export function normalizeVin(vin: string): string {
  return vin.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export function normalizePlate(plate: string): string {
  return plate.replace(/[\s-]+/g, "").toLocaleUpperCase("tr-TR");
}

export function encryptSensitive(plaintext: string): string {
  const key = readHexKey("SERVIQ_ENCRYPTION_KEY");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(AES_ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${PAYLOAD_VERSION}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSensitive(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== PAYLOAD_VERSION) {
    throw new Error("Invalid encrypted payload format.");
  }

  const [, ivHex, authTagHex, cipherHex] = parts;
  const key = readHexKey("SERVIQ_ENCRYPTION_KEY");
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const ciphertext = Buffer.from(cipherHex, "hex");

  const decipher = createDecipheriv(AES_ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString("utf8");
}

export function computeHmacHash(normalizedValue: string): string {
  const secret = readHexKey("SERVIQ_HMAC_SECRET");
  return createHmac("sha256", secret).update(normalizedValue, "utf8").digest("hex");
}

export interface PreparedVehicleIdentifiers {
  vinEncrypted: string;
  vinHash: string;
  plateEncrypted: string;
  plateHash: string;
}

export function prepareVehicleIdentifiers(
  vin: string,
  plate: string
): PreparedVehicleIdentifiers {
  const normalizedVin = normalizeVin(vin);
  const normalizedPlate = normalizePlate(plate);

  return {
    vinEncrypted: encryptSensitive(normalizedVin),
    vinHash: computeHmacHash(normalizedVin),
    plateEncrypted: encryptSensitive(normalizedPlate),
    plateHash: computeHmacHash(normalizedPlate),
  };
}

/**
 * Only for authenticated vehicle owners on their own dashboard.
 * Zero-Knowledge rule: service views must NEVER receive raw or decrypted VIN/plate.
 */
export function maskPlateForOwner(plate: string): string {
  const clean = normalizePlate(plate);
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 2)} *** ${clean.slice(-2)}`;
}

/**
 * Only for authenticated vehicle owners on their own dashboard.
 * Zero-Knowledge rule: service views must NEVER receive raw or decrypted VIN/plate.
 */
export function maskVinForOwner(vin: string): string {
  const clean = normalizeVin(vin);
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 3)}••••••••••${clean.slice(-4)}`;
}
