export type AdvisorIntent = "landing_info" | "basic_upgrade" | "pro_renew";

const RAW_DIGITS = (
  process.env.NEXT_PUBLIC_WHATSAPP_ADVISOR_PHONE ?? ""
).replace(/\D/g, "");

const ADVISOR_DIGITS = RAW_DIGITS.length >= 10 ? RAW_DIGITS : "905000000000";

export function isAdvisorPhoneConfigured(): boolean {
  return RAW_DIGITS.length >= 10;
}

export function getAdvisorDisplayPhone(): string {
  const custom = process.env.NEXT_PUBLIC_WHATSAPP_ADVISOR_DISPLAY?.trim();
  if (custom) return custom;

  if (ADVISOR_DIGITS.length === 12 && ADVISOR_DIGITS.startsWith("90")) {
    return `+90 ${ADVISOR_DIGITS.slice(2, 5)} ${ADVISOR_DIGITS.slice(5, 8)} ${ADVISOR_DIGITS.slice(8, 10)} ${ADVISOR_DIGITS.slice(10, 12)}`;
  }
  return `+${ADVISOR_DIGITS}`;
}

export function buildAdvisorWhatsAppUrl(
  intent: AdvisorIntent,
  serviceName?: string
): string {
  const name = serviceName?.trim() || "servisimiz";
  const text =
    intent === "pro_renew"
      ? `Merhaba SERVIQ Danışmanı, ${name} PRO üyeliğimizi devam ettirmek ve uzatma seçenekleri hakkında bilgi almak istiyorum.`
      : intent === "basic_upgrade"
        ? `Merhaba SERVIQ, ${name} için Basic hesaptan PRO pakete geçiş ve avantajlar hakkında bilgi almak istiyorum.`
        : "Merhaba SERVIQ, Basic ve PRO servis üyelik avantajları hakkında bilgi almak istiyorum.";

  return `https://wa.me/${ADVISOR_DIGITS}?text=${encodeURIComponent(text)}`;
}
