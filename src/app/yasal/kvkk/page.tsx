import type { Metadata } from "next";
import { LegalPageShell } from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "KVKK Aydınlatma Metni",
};

export default function KvkkPage() {
  return (
    <LegalPageShell
      title="KVKK Aydınlatma Metni"
      activeHref="/yasal/kvkk"
    >
      <p className="rounded-2xl border border-slate-200 bg-cloud px-4 py-3 font-semibold text-navy">
        Veri Sorumlusu: ..... (Adres: ....., E-posta: .....)
      </p>

      <p>
        6698 sayılı Kişisel Verilerin Korunması Kanunu (&apos;KVKK&apos;)
        uyarınca kişisel verileriniz (ad-soyad, iletişim bilgileri, araç
        ruhsat/şase/plaka bilgileri ve bakım kayıtları), yalnızca araç bakım
        geçmişinin oluşturulması, sahiplik doğrulaması ve izin verdiğiniz
        takdirde bakım hatırlatmaları ile geri çağırma bildirimlerinin
        iletilmesi amaçlarıyla işlenmektedir.
      </p>

      <div className="rounded-2xl border border-electric/25 bg-electric/5 p-4">
        <p className="text-navy">
          <strong>Veri Gizliliği İlkesi:</strong> Plaka ve şase numaranız
          veritabanında şifrelenerek saklanır. Ortak servis havuzunda adınız,
          telefonunuz, plaka ve şase numaranız diğer servislere gösterilmez;
          servisler yalnızca araç kapıdayken geçici oturum süresince teknik
          bakım özetini görür.
        </p>
      </div>

      <p>
        <strong>Haklarınız:</strong> KVKK&apos;nın 11. maddesi kapsamındaki
        bilgi talep etme, düzeltme, silme ve rıza geri çekme taleplerinizi .....
        e-posta adresine iletebilirsiniz. (Not: Platform şu anda pilot/test
        aşamasındadır.)
      </p>
    </LegalPageShell>
  );
}
