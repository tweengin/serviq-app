import { UserRole } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { getDirectoryListing } from "@/lib/directory";
import { ServiceDirectoryClient } from "@/components/directory/ServiceDirectoryClient";

export default async function ServislerPage() {
  await requireUser([UserRole.OWNER, UserRole.PLATFORM_ADMIN]);
  const initialData = await getDirectoryListing({});

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">
          Yetkili &amp; Özel Servisler
        </h1>
        <p className="text-sm font-medium text-slate-muted">
          Öncelikli PRO SERVIQ üyelerini, anlaşmalı sigorta/kasko firmalarını ve
          bölgedeki servis noktalarını inceleyin.
        </p>
      </div>

      <ServiceDirectoryClient initialData={initialData} />
    </div>
  );
}
