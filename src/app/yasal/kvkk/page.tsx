import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { LEGAL_CONFIG } from "@/config/legal";

export const metadata: Metadata = {
  title: "KVKK Aydınlatma Metni",
};

export default function KvkkPage() {
  return (
    <LegalPageShell title="KVKK Aydınlatma Metni" activeHref="/yasal/kvkk">
      <div className="rounded-2xl border border-amber-warn/35 bg-amber-warn/10 px-4 py-3 text-xs font-semibold text-navy">
        <strong>Pilot &amp; Test Aşaması Notu:</strong>{" "}
        {LEGAL_CONFIG.brandName} şu anda kapalı pilot ve test aşamasındadır.
        Belge sürümü: <span className="font-mono">{LEGAL_CONFIG.documentVersion}</span>.
      </div>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-navy">
          1. Veri Sorumlusunun Kimliği
        </h2>
        <div className="rounded-2xl border border-slate-200 bg-cloud px-4 py-3 text-xs leading-relaxed text-navy sm:text-sm">
          <p>
            <strong>Unvan / İşletmeci:</strong> {LEGAL_CONFIG.companyName}
          </p>
          <p>
            <strong>Vergi Dairesi / No:</strong> {LEGAL_CONFIG.taxOffice} /{" "}
            {LEGAL_CONFIG.taxNumber}
          </p>
          <p>
            <strong>MERSİS No:</strong> {LEGAL_CONFIG.mersisNo}
          </p>
          <p>
            <strong>Adres:</strong> {LEGAL_CONFIG.address}
          </p>
          <p>
            <strong>KVKK Başvuru E-posta:</strong>{" "}
            {LEGAL_CONFIG.kvkkContactEmail}
          </p>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-navy">
          2. İşlenen Kişisel Veriler ve İşleme Amaçları
        </h2>
        <p>
          6698 sayılı Kişisel Verilerin Korunması Kanunu (&apos;KVKK&apos;)
          kapsamında; kimlik ve iletişim bilgileriniz (ad-soyad, e-posta,
          telefon), araç tanımlama verileriniz (şase ve plaka — şifreli/hashli
          biçimde), bakım ve işlem kayıtlarınız, kanıt fotoğraflarınız
          (kilometre kadranı ve isteğe bağlı fatura görseli), rıza tarihçesi
          loglarınız (onay zamanı, belge sürümü, IP adresi ve tarayıcı bilgisi)
          ile işlem güvenliği kayıtları; yalnızca dijital araç bakım geçmişinin
          oluşturulması, sahiplik doğrulaması, servis hizmetlerinin yürütülmesi
          ve tercih ettiğiniz bildirimlerin iletilmesi amaçlarıyla işlenmektedir.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-navy">
          3. Hukuki Sebepler ve Açık Rıza Ayrımı
        </h2>
        <p>
          Kişisel verileriniz; KVKK m.5/2 kapsamındaki sözleşmenin kurulması ve
          ifası, veri sorumlusunun hukuki yükümlülüğünü yerine getirmesi ve bir
          hakkın tesisi/korunması sebepleriyle; aşağıda birbirinden tamamen
          bağımsız tanımlanan tercihler ise yalnızca{" "}
          <strong>açık rızanız</strong> ile işlenir:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Ortak Havuz Paylaşım İzni:</strong> Aracınızın teknik bakım
            özetinin yalnızca serviste aktif iş emri oturumu süresince yetkili
            PRO servislere gösterilmesi.
          </li>
          <li>
            <strong>Hizmet ve Geri Çağırma Bildirimleri:</strong> Bakım tamamlandı
            özeti, yaklaşan periyodik bakım hatırlatması ve eksik/hatalı işlem
            bilgilendirmeleri.
          </li>
          <li>
            <strong>Kampanya ve Ticari İleti İzni (İYS Uyumlu):</strong> İndirim
            kuponu, sezonluk fırsat ve tanıtım iletileri. Bu izin varsayılan
            olarak <strong>kapalıdır</strong>; hizmet bildirimlerinden tamamen
            bağımsızdır ve dilediğiniz an geri çekilebilir.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-navy">
          4. Alıcı Grupları ve Veri Paylaşımı (Gizlilik Odaklı Mimari)
        </h2>
        <div className="rounded-2xl border border-electric/25 bg-electric/5 p-4 text-navy">
          <p>
            <strong>Gizlilik Odaklı Mimari (Plaka ve Şase Gizli):</strong> Plaka ve
            şase numaranız veritabanında <span className="font-mono">AES-256-GCM</span>{" "}
            ile şifrelenerek saklanır. Ortak servis havuzunda adınız,
            telefonunuz, plaka ve şase numaranız diğer servislere asla
            gösterilmez. Servisler ortak havuzda{" "}
            <strong>fatura fotoğraflarını kesinlikle göremez</strong>; fatura
            görseline yalnızca faturayı yükleyen araç sahibi erişebilir,
            servisler ve platform yöneticileri fatura görsellerini
            görüntüleyemez.
          </p>
        </div>
        <p>
          Verileriniz; açık rızanız ve teknik gereklilikler çerçevesinde
          yalnızca hizmet aldığınız oto servis işletmesi, barındırma/altyapı
          sağlayıcıları ve kanunen yetkili kamu kurumlarıyla paylaşılabilir.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-navy">
          5. Yurt Dışına Veri Aktarımı Bilgilendirmesi
        </h2>
        <p>
          Platformun pilot ve test sürecinde kullanılan bulut barındırma ve
          veritabanı altyapısının bir bölümü yurt dışı veri merkezlerinde
          bulunabilmektedir. Bu süreçte veriler şifrelenmiş bağlantı ve en az
          veri ilkesiyle işlenir. Ticari/canlı sürüme geçişte{" "}
          <strong>Türkiye lokasyonlu barındırma ve veritabanı altyapısına</strong>{" "}
          geçilmesi hedeflenmekte olup KVKK m.9 kapsamındaki aktarım şartlarına
          uyum sağlanacaktır.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-navy">
          6. Saklama ve İmha Süreleri
        </h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>KM Kadranı ve Fatura Fotoğrafları:</strong> Yükleme
            tarihinden itibaren en fazla{" "}
            <strong>{LEGAL_CONFIG.evidenceRetentionYears} yıl</strong> süreyle
            erişim kontrollü biçimde saklanır; süre dolduğunda veya geçerli silme
            talebi ulaştığında otomatik imha betiğiyle sistemden kalıcı olarak
            silinerek kayıt anonimleştirilir.
          </li>
          <li>
            <strong>Rıza Tarihçesi ve Denetim Kayıtları:</strong> Yasal ispat ve
            güvenlik yükümlülükleri kapsamında ilgili zamanaşımı süreleri
            boyunca değiştirilemez biçimde muhafaza edilir.
          </li>
          <li>
            <strong>Hesap ve Araç Teknik Kayıtları:</strong> Hesabınız aktif
            olduğu sürece saklanır; silme talebiniz sonrası kimlik/iletişim ve
            görsel verileriniz yasal zorunluluklar saklı kalmak üzere silinir
            veya anonimleştirilir.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold text-navy">
          7. İlgili Kişinin Hakları ve Başvuru Usulü (KVKK m.11)
        </h2>
        <p>
          KVKK&apos;nın 11. maddesi uyarınca; kişisel verilerinizin işlenip
          işlenmediğini öğrenme, bilgi talep etme, amacına uygun kullanılıp
          kullanılmadığını kontrol etme, düzeltme, silme veya yok edilmesini
          isteme, yurt içi/dışı aktarıldığı üçüncü kişileri öğrenme, açık
          rızanızı geri çekme ve zararın giderilmesini talep etme haklarına
          sahipsiniz.
        </p>
        <p>
          Taleplerinizi kimliğinizi doğrulayıcı bilgilerle birlikte{" "}
          <strong>{LEGAL_CONFIG.kvkkContactEmail}</strong> e-posta adresine veya{" "}
          <strong>{LEGAL_CONFIG.address}</strong> adresine iletebilirsiniz.
        </p>
      </section>
    </LegalPageShell>
  );
}
