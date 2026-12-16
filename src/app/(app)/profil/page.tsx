import { Shield, User } from "lucide-react";
import { UserRole } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { formatTrPhoneDisplay } from "@/lib/phone";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { ProfileEditForm } from "@/components/profile/ProfileEditForm";

export default async function ProfilPage() {
  const user = await requireUser([UserRole.OWNER, UserRole.PLATFORM_ADMIN]);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-electric/10 text-electric">
              <User className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-navy">
                {user.fullName}
              </h1>
              {user.email && (
                <p className="text-sm font-semibold text-slate-muted">
                  {user.email}
                </p>
              )}
              {user.phone && (
                <p className="font-mono text-xs font-semibold text-slate-muted">
                  {formatTrPhoneDisplay(user.phone)}
                </p>
              )}
            </div>
          </div>

          <LogoutButton />
        </div>

        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-100 bg-cloud p-4">
          <Shield className="h-5 w-5 shrink-0 text-navy" />
          <p className="text-xs font-semibold text-slate-muted">
            Araç teslim edildiğinde servis iş emri oturumu otomatik kapanır ve
            ham şase/plaka paylaşımı sonlanır.
          </p>
        </div>
      </div>

      <ProfileEditForm
        initialFullName={user.fullName}
        initialEmail={user.email ?? ""}
        initialPhoneDisplay={
          user.phone ? formatTrPhoneDisplay(user.phone) : ""
        }
      />
    </div>
  );
}
