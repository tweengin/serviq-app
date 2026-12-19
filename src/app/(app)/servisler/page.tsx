import { UserRole } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { getDirectoryListing } from "@/lib/directory";
import { ServiceDirectoryClient } from "@/components/directory/ServiceDirectoryClient";

export default async function ServislerPage() {
  await requireUser([UserRole.OWNER, UserRole.PLATFORM_ADMIN]);
  const initialData = await getDirectoryListing({});
  const mapsApiKey =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy">
          Doğrulanmış Üye &amp; Bölge Servisleri
        </h1>
        <p className="text-sm font-medium text-slate-muted">
          Öncelikli PRO SERVIQ üyelerini, anlaşmalı sigorta/kasko firmalarını ve
          yakınımdaki servis noktalarını inceleyin.
        </p>
      </div>

      <ServiceDirectoryClient
        initialData={initialData}
        mapsApiKey={mapsApiKey}
        enableInAppRoute
      />
    </div>
  );
}
