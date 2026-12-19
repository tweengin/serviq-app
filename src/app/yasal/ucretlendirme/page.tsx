import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { LEGAL_CONFIG } from "@/config/legal";

export const metadata: Metadata = {
  title: "Ücretlendirme ve Abonelik Koşulları",
};

export default function UcretlendirmePage() {
  return (
    <LegalPageShell
      title="Ücretlendirme ve PRO Abonelik Koşulları"
      activeHref="/yasal/ucretlendirme"
    >
      <p>
        <strong>1. Araç Sahipleri:</strong> Araç sahipleri için araç ekleme,
        bakım takibi ve hatırlatma özellikleri ücretsizdir.
      </p>

      <p>
        <strong>2. Servis Paketleri:</strong> Oto servisler için Basic paket
        ücretsizdir. PRO paket yeni kayıtlarda 90 gün ücretsiz deneme olarak
        tanımlanır.
      </p>

      <p>
        <strong>3. Ücretli Döneme Geçiş:</strong> Pilot/test süreci tamamlanıp
        ticari abonelik aktif edildiğinde, güncel aylık/yıllık abonelik
        bedelleri servis panelinde önceden ilan edilir. Servis yöneticisinin
        açık satın alma onayı olmadan hiçbir karttan otomatik tahsilat
        yapılmaz; onay verilmediği takdirde hesap ücretsiz Basic paket
        haklarıyla devam eder. (Sürüm: {LEGAL_CONFIG.documentVersion})
      </p>
    </LegalPageShell>
  );
}
