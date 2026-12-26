import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  Car,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import {
  ConsentScope,
  ConsentStatus,
  OwnershipClaimReason,
  OwnershipClaimStatus,
  PlateChangeStatus,
  RecordSource,
  UserRole,
} from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { decryptSensitive } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { resolveVehicleVisual } from "@/lib/vehicle-catalog";
import { VehicleHeroCard } from "@/components/vehicle/VehicleHeroCard";
import { AddVehicleForm } from "@/components/vehicle/AddVehicleForm";
import { PlateChangeAlertCard } from "@/components/vehicle/PlateChangeAlertCard";
import { OwnershipClaimsCard } from "@/components/vehicle/OwnershipClaimsCard";
import { ServiceActivityChart } from "@/components/vehicle/ServiceActivityChart";
import { OwnerInboxCard } from "@/components/owner/OwnerInboxCard";
import { CountUp } from "@/components/bits/CountUp";
import { MaintenanceCategoryBadges } from "@/components/vehicle/MaintenanceCategoryBadges";
import { parseCategoryGroups } from "@/lib/maintenance-categories";

export const dynamic = "force-dynamic";

export default async function PanelPage() {
  const user = await requireUser([UserRole.OWNER, UserRole.PLATFORM_ADMIN]);

  const [vehicles, ownerMessages, ownerRepliedReviews, incomingClaims, outgoingClaims] = await Promise.all([
    prisma.vehicle.findMany({
      where: { ownerId: user.id },
      include: {
        consents: {
          where: { scope: ConsentScope.SERVICE_HISTORY_READ },
          orderBy: { grantedAt: "desc" },
          take: 1,
        },
        plateChangeProposals: {
          where: { status: PlateChangeStatus.PENDING },
          include: {
            proposedByService: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        maintenanceRecords: {
          orderBy: { performedAt: "desc" },
          take: 8,
          include: {
            serviceCenter: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.serviceMessage.findMany({
      where: { senderUserId: user.id },
      include: { serviceCenter: { select: { name: true } } },
      orderBy: [{ repliedAt: "desc" }, { createdAt: "desc" }],
      take: 12,
    }),
    prisma.serviceReview.findMany({
      where: { authorUserId: user.id, serviceReply: { not: null } },
      include: { serviceCenter: { select: { name: true } } },
      orderBy: { repliedAt: "desc" },
      take: 8,
    }),
    prisma.ownershipClaimRequest.findMany({
      where: {
        currentOwnerId: user.id,
        reason: OwnershipClaimReason.OWNED_BY_OTHER,
        status: {
          in: [
            OwnershipClaimStatus.PENDING,
            OwnershipClaimStatus.DISPUTED_BY_OWNER,
          ],
        },
        vehicle: { ownerId: user.id },
      },
      include: {
        vehicle: {
          select: { brand: true, model: true, year: true, plateEncrypted: true },
        },
        claimantUser: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.ownershipClaimRequest.findMany({
      where: { claimantUserId: user.id },
      include: {
        vehicle: { select: { brand: true, model: true, year: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const primaryVehicle = vehicles[0] ?? null;
  const ownerPlate = primaryVehicle
    ? decryptSensitive(primaryVehicle.plateEncrypted)
    : null;
  const primaryVisual = primaryVehicle
    ? resolveVehicleVisual(
        primaryVehicle.brand,
        primaryVehicle.model,
        primaryVehicle.bodyType
      )
    : null;

  const allRecords = vehicles.flatMap((v) => v.maintenanceRecords);
  const verifiedCount = allRecords.filter(
    (r) => r.source === RecordSource.SERVICE_VERIFIED
  ).length;
  const verifiedPct =
    allRecords.length > 0
      ? Math.round((verifiedCount / allRecords.length) * 100)
      : 100;

  const nextServiceRecord =
    primaryVehicle?.maintenanceRecords.find((r) => r.nextServiceKm !== null) ??
    null;
  const nextServiceKm = nextServiceRecord?.nextServiceKm ?? null;
  const consentActive =
    primaryVehicle?.consents[0]?.status === ConsentStatus.ACTIVE;

  const firstName = user.fullName.split(" ")[0] || user.fullName;

  return (
    <div className="min-w-0 space-y-6 overflow-x-clip">
      <OwnershipClaimsCard
        incoming={incomingClaims.map((c) => ({
          id: c.id,
          vehicleLabel: `${c.vehicle.year} ${c.vehicle.brand} ${c.vehicle.model}`,
          currentPlate: decryptSensitive(c.vehicle.plateEncrypted),
          requestedPlate: decryptSensitive(c.requestedPlateEncrypted),
          claimantMaskedName: c.claimantUser.fullName
            .trim()
            .split(/\s+/)
            .map((p) => (p.length <= 1 ? `${p}*` : `${p[0]}***`))
            .join(" "),
          proofPhotoUrl: c.proofPhotoUrl,
          note: c.note,
          status: c.status,
          createdAt: c.createdAt.toISOString(),
        }))}
        outgoing={outgoingClaims.map((c) => ({
          id: c.id,
          reason: c.reason,
          status: c.status,
          vehicleLabel:
            c.reason === OwnershipClaimReason.PLATE_COLLISION &&
            c.requestedBrand &&
            c.requestedModel
              ? `${c.requestedYear ?? ""} ${c.requestedBrand} ${c.requestedModel}`.trim()
              : `${c.vehicle.year} ${c.vehicle.brand} ${c.vehicle.model}`,
          requestedPlate: decryptSensitive(c.requestedPlateEncrypted),
          resolutionNote: c.resolutionNote,
          createdAt: c.createdAt.toISOString(),
        }))}
      />

      {/* Pending Plate Change Alerts */}
      {primaryVehicle &&
        ownerPlate &&
        primaryVehicle.plateChangeProposals.map((proposal) => (
          <PlateChangeAlertCard
            key={proposal.id}
            proposalId={proposal.id}
            vehicleLabel={`${primaryVehicle.brand} ${primaryVehicle.model}`}
            currentPlate={ownerPlate}
            proposedPlate={decryptSensitive(proposal.newPlateEncrypted)}
            serviceName={proposal.proposedByService.name}
          />
        ))}

      {/* Prominent Service Replies & Customer Messages Box (Always Top-Visible) */}
      <OwnerInboxCard
        initialMessages={ownerMessages.map((m) => ({
          id: m.id,
          serviceName: m.serviceCenter.name,
          subject: m.subject,
          body: m.body,
          serviceReply: m.serviceReply,
          repliedAt: m.repliedAt?.toISOString() ?? null,
          ownerReadAt: m.ownerReadAt?.toISOString() ?? null,
          createdAt: m.createdAt.toISOString(),
        }))}
        initialRepliedReviews={ownerRepliedReviews.map((r) => ({
          id: r.id,
          serviceName: r.serviceCenter.name,
          rating: r.rating,
          comment: r.comment,
          serviceReply: r.serviceReply ?? "",
          repliedAt: r.repliedAt?.toISOString() ?? null,
          ownerReadAt: r.ownerReadAt?.toISOString() ?? null,
        }))}
      />

      {/* Desktop Studio Welcome Banner (matching reference dashboard) */}
      {primaryVehicle && ownerPlate && primaryVisual ? (
        <section className="serviq-card relative hidden overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-r from-[#E6F0FF] via-[#F4F8FF] to-[#DBEAFE] p-6 lg:block">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-digital-green px-3 py-1 text-xs font-extrabold text-white shadow-xs">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Doğrulanmış Dijital Araç
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight text-navy">
                Hoş Geldiniz, {firstName} Bey
              </h1>
              <p className="text-sm font-medium text-slate-muted">
                Aracınızın tüm geçmişi artık tek platformda.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <span className="rounded-xl bg-white px-3.5 py-2 font-mono text-xs font-extrabold text-navy shadow-xs">
                  {ownerPlate}
                </span>
                <span className="rounded-xl bg-white/80 px-3.5 py-2 text-xs font-bold text-navy">
                  {primaryVehicle.year} {primaryVehicle.brand}{" "}
                  {primaryVehicle.model}
                </span>
                <span className="rounded-xl bg-electric/10 px-3.5 py-2 text-xs font-extrabold text-electric">
                  <CountUp to={primaryVehicle.currentKm} suffix=" km" />
                </span>
              </div>
            </div>

            <div className="relative flex h-44 items-center justify-end lg:col-span-5">
              <img
                src={primaryVisual.imageSrc}
                alt={`${primaryVehicle.brand} ${primaryVehicle.model}`}
                className="h-full w-full object-contain [mask-image:radial-gradient(ellipse_78%_76%_at_50%_52%,black_58%,transparent_96%)]"
              />
            </div>
          </div>
        </section>
      ) : (
        <section className="serviq-card relative space-y-4 overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-r from-[#E6F0FF] via-[#F4F8FF] to-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-extrabold text-navy">
                Hoş Geldiniz, {user.fullName}
              </h1>
              <p className="mt-1 text-sm font-medium text-slate-muted">
                Plaka ve şase numaranızla aracınızı ekleyin — serviste daha önce
                bakım yapıldıysa tüm geçmişi otomatik hesabınıza bağlanır.
              </p>
            </div>
            <Link
              href="/araclarim"
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-xs font-extrabold text-navy transition hover:border-electric"
            >
              Garaj Sayfası →
            </Link>
          </div>
          <AddVehicleForm />
        </section>
      )}

      {/* Mobile Showroom Hero Card */}
      {primaryVehicle && ownerPlate && (
        <div className="lg:hidden">
          <VehicleHeroCard
            brand={primaryVehicle.brand}
            model={primaryVehicle.model}
            year={primaryVehicle.year}
            bodyType={primaryVehicle.bodyType}
            currentKm={primaryVehicle.currentKm}
            displayPlate={ownerPlate}
            nextServiceKm={nextServiceKm}
          />
        </div>
      )}

      {/* Desktop 3 KPI Cards */}
      <section className="hidden gap-4 lg:grid lg:grid-cols-3">
        <div className="serviq-card flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-electric/10 text-electric">
            <Car className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-muted">
              Kayıtlı Araç
            </p>
            <p className="text-2xl font-extrabold text-navy">
              <CountUp to={vehicles.length} durationMs={650} />
            </p>
          </div>
        </div>

        <div className="serviq-card flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-navy/10 text-navy">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-muted">
              Toplam Servis Kaydı
            </p>
            <p className="text-2xl font-extrabold text-navy">
              <CountUp to={allRecords.length} durationMs={700} />
            </p>
          </div>
        </div>

        <div className="serviq-card flex items-center gap-4 rounded-2xl border border-slate-200/90 bg-white p-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-digital-green/15 text-digital-green">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-muted">
              Doğrulanmış Kayıt
            </p>
            <p className="text-2xl font-extrabold text-digital-green">
              <CountUp to={verifiedPct} prefix="%" suffix=" Güvenli" />
            </p>
          </div>
        </div>
      </section>

      {/* Desktop Activity Chart + Upcoming Maintenance */}
      {primaryVehicle && (
        <section className="hidden gap-6 lg:grid lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ServiceActivityChart verifiedRate={verifiedPct} />
          </div>

          <div className="serviq-card flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-6 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-navy">
                Yaklaşan Bakımlar
              </h2>
              <Link
                href="/araclarim"
                className="text-xs font-bold text-electric hover:underline"
              >
                Tümünü Gör →
              </Link>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-amber-warn/10 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <CalendarClock className="h-5 w-5 shrink-0 text-amber-warn" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-navy">
                      Periyodik Bakım
                    </p>
                    <p className="text-[11px] font-semibold text-slate-muted">
                      {nextServiceKm
                        ? `${nextServiceKm.toLocaleString("tr-TR")} km hedefi`
                        : "15.000 km veya 12 ay"}
                    </p>
                  </div>
                </div>
                {nextServiceKm && nextServiceKm > primaryVehicle.currentKm && (
                  <span className="shrink-0 rounded-full bg-amber-warn px-2.5 py-1 text-[11px] font-extrabold text-white">
                    {(nextServiceKm - primaryVehicle.currentKm).toLocaleString(
                      "tr-TR"
                    )}{" "}
                    km
                  </span>
                )}
              </div>

              <div className="mt-2 divide-y divide-slate-100">
                <div className="flex items-center justify-between gap-2 py-3 text-xs">
                  <span className="font-bold text-navy">
                    Yağ &amp; Filtre Kontrolü
                  </span>
                  <span className="shrink-0 font-semibold text-slate-muted">
                    Her 10.000 km
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 py-3 text-xs">
                  <span className="font-bold text-navy">Paylaşım İzni</span>
                  <span
                    className={`shrink-0 font-extrabold ${
                      consentActive ? "text-digital-green" : "text-slate-muted"
                    }`}
                  >
                    {consentActive ? "Pro Açık" : "Kapalı"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Quick Access Grid (Mobile & Tablet 48px+ touch targets) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link
          href="/araclarim"
          className="serviq-card flex min-h-24 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 transition hover:border-electric"
        >
          <Wrench className="h-5 w-5 text-electric" />
          <span className="text-sm font-bold text-navy">Servis Geçmişi</span>
        </Link>

        <Link
          href="/araclarim"
          className="serviq-card flex min-h-24 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 transition hover:border-electric"
        >
          <Camera className="h-5 w-5 text-electric" />
          <span className="text-sm font-bold text-navy">Beyan Ekle</span>
        </Link>

        <Link
          href="/servisler"
          className="serviq-card flex min-h-24 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 transition hover:border-electric"
        >
          <MapPin className="h-5 w-5 text-electric" />
          <span className="text-sm font-bold text-navy">Yakın Servisler</span>
        </Link>

        <Link
          href="/araclarim"
          className="serviq-card flex min-h-24 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 transition hover:border-electric"
        >
          <ShieldCheck className="h-5 w-5 text-digital-green" />
          <span className="text-sm font-bold text-navy">
            {consentActive ? "Paylaşım Açık" : "Paylaşım Ayarı"}
          </span>
        </Link>
      </section>

      {/* Recent Maintenance Records */}
      {primaryVehicle && (
        <section className="serviq-card rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between pb-4">
            <h2 className="text-base font-extrabold text-navy">
              Araç Servis Geçmişi
            </h2>
            <Link
              href="/araclarim"
              className="text-xs font-bold text-electric hover:underline"
            >
              Tümünü Gör →
            </Link>
          </div>

          {primaryVehicle.maintenanceRecords.length === 0 ? (
            <div className="border-t border-slate-100 py-6 text-center text-xs font-medium text-slate-muted">
              Bu araç için henüz bakım kaydı bulunmuyor.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {primaryVehicle.maintenanceRecords.slice(0, 5).map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-3.5 sm:flex-nowrap sm:items-center sm:gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-words text-sm font-bold text-navy">
                        {rec.title}
                      </p>
                      {rec.kmWarning && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-warn/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-warn">
                          <AlertTriangle className="h-3 w-3" />
                          KM Uyarısı
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 break-words text-xs font-medium text-slate-muted">
                      {rec.serviceCenter?.name ?? "Araç Sahibi Beyanı"} •{" "}
                      {rec.kmAtService.toLocaleString("tr-TR")} km •{" "}
                      {rec.performedAt.toLocaleDateString("tr-TR")}
                    </p>
                    <MaintenanceCategoryBadges
                      groups={parseCategoryGroups(rec.categoryItemsJson)}
                      compact
                    />
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-digital-green">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {rec.source === "SERVICE_VERIFIED" ? "Doğrulandı" : "Beyan"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
