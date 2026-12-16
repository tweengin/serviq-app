import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getCurrentUser, getHomePathForRole } from "@/lib/auth";
import { isGoogleOAuthConfigured } from "@/lib/oauth";
import { claimVehicleByApprovalToken } from "@/lib/vehicle-claim";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { EmailAuthForm } from "@/components/auth/EmailAuthForm";

export default async function GirisPage({
  searchParams,
}: {
  searchParams: Promise<{
    intent?: string;
    oauth_notice?: string;
    claimToken?: string;
  }>;
}) {
  const user = await getCurrentUser();
  const params = await searchParams;
  const claimToken = params.claimToken?.trim() || undefined;

  if (user) {
    if (claimToken && user.role !== "SERVICE_ADMIN") {
      await claimVehicleByApprovalToken({
        token: claimToken,
        userId: user.id,
        grantConsents: true,
      });
    }
    redirect(getHomePathForRole(user.role));
  }

  const isServiceIntent = params.intent === "service";

  return (
    <div className="min-h-screen bg-cloud text-navy flex flex-col">
      <header className="border-b border-white/10 bg-navy text-white">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="shrink-0">
            <ServiqLogo variant="dark" size="sm" />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
            Ana Sayfa
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
            <ShieldCheck className="h-4 w-4 text-digital-green" />
            Pilot Giriş &amp; Üyelik
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-navy">
            SERVIQ Hesabına Gir
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-muted">
            E-posta ve şifrenizle veya Google hesabınızla ücretsiz oturum
            açın. SMS/WhatsApp OTP sonraki fazda aktifleştirilecektir.
          </p>

          <div className="mt-5">
            <EmailAuthForm
              initialMode={isServiceIntent || Boolean(claimToken) ? "register" : "login"}
              initialRole={isServiceIntent ? "SERVICE_ADMIN" : "OWNER"}
              googleConfigured={isGoogleOAuthConfigured()}
              oauthNotice={params.oauth_notice}
              claimToken={claimToken}
              showDevHelpers={process.env.NODE_ENV !== "production"}
            />
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
