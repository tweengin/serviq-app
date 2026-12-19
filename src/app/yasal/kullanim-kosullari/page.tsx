import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { LEGAL_CONFIG } from "@/config/legal";

export const metadata: Metadata = {
  title: "Kullanım Koşulları",
};

export default function KullanimKosullariPage() {
  return (
    <LegalPageShell
      title="Kullanım Koşulları"
      activeHref="/yasal/kullanim-kosullari"
    >
      <p>
        <strong>1. Hizmetin Kapsamı:</strong> {LEGAL_CONFIG.brandName}, araç sahipleri ile oto
        servisler arasında dijital teknik bakım hafızası sunan bir yazılım
        platformudur; servislerin yaptığı mekanik işlemlerin kalitesinden veya
        garanti koşullarından ilgili servis işletmesi sorumludur.
      </p>

      <p>
        <strong>2. Kayıt Türleri:</strong> Üye servislerce girilen kayıtlar
        &apos;Servis Onaylı&apos;, araç sahiplerinin yüklediği kayıtlar ise
        &apos;Araç Sahibi Beyanı&apos; olarak etiketlenir ve doğruluğu
        kullanıcının yüklediği belgelere dayanır.
      </p>

      <p>
        <strong>3. Pilot/Test Aşaması:</strong> Platform şu anda pilot test
        aşamasındadır. Test sürecinde kesintiler yaşanabilir veya test verileri
        güncellenebilir. (Sürüm: {LEGAL_CONFIG.documentVersion})
      </p>
    </LegalPageShell>
  );
}
