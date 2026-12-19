/**
 * Merkezi şirket künyesi ve yasal belge yapılandırması.
 * Gerçek şirket bilgileri geldiğinde yalnızca bu dosya güncellenir.
 */
export const LEGAL_CONFIG = {
  brandName: "SERVIQ",
  brandTagline: "Akıllı Servis, Güvenli Yolculuk",
  companyName: ".....",
  taxOffice: ".....",
  taxNumber: ".....",
  mersisNo: ".....",
  address: ".....",
  email: ".....",
  kvkkContactEmail: ".....",
  documentVersion: "v1.0-pilot",
  evidenceRetentionYears: 3,
  isPilotPhase: true,
} as const;
