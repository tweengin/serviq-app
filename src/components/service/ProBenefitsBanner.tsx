import {
  Award,
  BarChart3,
  BellRing,
  CheckCircle2,
  History,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { ShinyText } from "@/components/bits/ShinyText";

export function ProBenefitsBanner({ isPro }: { isPro: boolean }) {
  const features = [
    { icon: History, title: "Tam Ağ Geçmişi", tag: "Tüm servis kayıtları" },
    {
      icon: MessageCircle,
      title: "WhatsApp Onay Linki",
      tag: "Servis adınızla özet",
    },
    {
      icon: BarChart3,
      title: "Günlük / Haftalık Rapor",
      tag: "Marka & parça analizi",
    },
    {
      icon: BellRing,
      title: "İzinli Geri Çağırma",
      tag: "Tek tık müşteri daveti",
    },
  ];

  if (isPro) {
    return (
      <section className="serviq-card grid gap-3 rounded-3xl border border-electric/25 bg-white p-4 sm:grid-cols-4">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="flex items-center gap-3 rounded-2xl bg-cloud px-3.5 py-3"
            >
              <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-digital-green/15 text-digital-green">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate text-xs font-extrabold text-navy">
                  {f.title}
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-digital-green" />
                </p>
                <p className="truncate text-[11px] font-medium text-slate-muted">
                  {f.tag}
                </p>
              </div>
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-3xl bg-navy p-6 text-white shadow-lg">
      <img
        src="/banners/pro-workshop.jpg"
        alt="SERVIQ PRO Avantajları"
        className="absolute inset-0 h-full w-full object-cover opacity-30"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/85 to-electric/45" />

      <div className="relative space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-electric px-3 py-1 text-xs font-extrabold text-white">
              <Sparkles className="h-3.5 w-3.5" />
              <ShinyText text="PRO PAKET AVANTAJLARI" />
            </span>
            <h2 className="mt-2 text-lg font-extrabold sm:text-xl">
              İlk 90 Gün Ücretsiz Pro ile Tüm Kilidi Açın
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold backdrop-blur-xs">
            <Award className="h-4 w-4 text-digital-green" />
            Üst Sıra Servis Vitrini
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md"
              >
                <Icon className="h-5 w-5 text-digital-green" />
                <p className="mt-2 text-xs font-extrabold text-white">
                  {f.title}
                </p>
                <p className="text-[11px] font-medium text-slate-200">{f.tag}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
