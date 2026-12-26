import { AlertTriangle, CheckCircle2, Lock } from "lucide-react";
import {
  ConsentScope,
  ConsentStatus,
  OwnershipClaimReason,
  OwnershipClaimStatus,
  PlateChangeStatus,
  UserRole,
} from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { decryptSensitive, maskVinForOwner } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { AddVehicleForm } from "@/components/vehicle/AddVehicleForm";
import { ConsentToggleCard } from "@/components/vehicle/ConsentToggleCard";
import { OwnerDeclarationForm } from "@/components/vehicle/OwnerDeclarationForm";
import { PlateChangeAlertCard } from "@/components/vehicle/PlateChangeAlertCard";
import { OwnershipClaimsCard } from "@/components/vehicle/OwnershipClaimsCard";
import { VehicleHeroCard } from "@/components/vehicle/VehicleHeroCard";
import { MaintenanceCategoryBadges } from "@/components/vehicle/MaintenanceCategoryBadges";
import { parseCategoryGroups } from "@/lib/maintenance-categories";

export default async function AraclarimPage({
  searchParams,
}: {
  searchParams?: Promise<{
    placeId?: string;
    serviceId?: string;
    serviceName?: string;
  }>;
}) {
  const user = await requireUser([UserRole.OWNER, UserRole.PLATFORM_ADMIN]);
  const resolvedParams = searchParams ? await searchParams : {};
  const externalPlaceIdParam = resolvedParams.placeId?.trim() || null;
  const serviceIdParam = resolvedParams.serviceId?.trim() || null;
  const serviceNameParam = resolvedParams.serviceName?.trim() || null;

  const [vehicles, categories, incomingClaims, outgoingClaims] = await Promise.all([
    prisma.vehicle.findMany({
      where: { ownerId: user.id },
      include: {
        consents: {
          where: {
            scope: {
              in: [
                ConsentScope.SERVICE_HISTORY_READ,
                ConsentScope.RECALL_CONTACT,
                ConsentScope.MARKETING_OPT_IN,
              ],
            },
          },
          orderBy: { grantedAt: "desc" },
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
          include: {
            serviceCenter: { select: { name: true, city: true, district: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.maintenanceCategory.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        defaultIntervalKm: true,
      },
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
      take: 15,
    }),
  ]);

  // Privacy guard after 2nd-hand transfer: determine which invoice evidence files belong to the current user
  const invoiceFilenames = vehicles
    .flatMap((v) => v.maintenanceRecords)
    .map((r) => r.invoicePhotoUrl)
    .filter((u): u is string => Boolean(u))
    .map((u) => /^\/api\/uploads\/invoice\/([^/?#]+)$/.exec(u)?.[1])
    .filter((f): f is string => Boolean(f));

  const invoiceEvidenceRows =
    invoiceFilenames.length > 0
      ? await prisma.evidenceFile.findMany({
          where: { kind: "invoice", filename: { in: invoiceFilenames } },
          select: { filename: true, uploadedById: true },
        })
      : [];
  const invoiceOwnerMap = new Map(
    invoiceEvidenceRows.map((row) => [row.filename, row.uploadedById])
  );
  function canViewOwnInvoice(url: string | null): boolean {
    if (!url) return false;
    const filename = /^\/api\/uploads\/invoice\/([^/?#]+)$/.exec(url)?.[1];
    if (!filename) return false;
    const uploadedById = invoiceOwnerMap.get(filename);
    return !uploadedById || uploadedById === user.id;
  }

  return (
    <div className="space-y-6">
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
      {/* Studio Garage Header Banner */}
      <div className="serviq-card relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-r from-[#E6F0FF] via-[#F4F8FF] to-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-electric shadow-xs">
              <Lock className="h-3.5 w-3.5 text-digital-green" />
              AES-256 Şifreli Dijital Garaj
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-navy">
              Araçlarım
            </h1>
            <p className="text-sm font-medium text-slate-muted">
              Her yeni araç otomatik stüdyo görünümü, paylaşım izni ve kanıtlı
              bakım geçmişiyle korunur.
            </p>
          </div>

          <AddVehicleForm />
        </div>
      </div>

      {vehicles.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-sm font-medium text-slate-muted shadow-sm">
          Henüz kayıtlı aracınız bulunmuyor. Yukarıdaki &ldquo;Yeni Araç Ekle&rdquo;
          butonuyla şifreli kaydınızı oluşturabilirsiniz.
        </div>
      ) : (
        <div className="space-y-8">
          {vehicles.map((v, idx) => {
            const ownerPlate = decryptSensitive(v.plateEncrypted);
            const maskedVin = maskVinForOwner(decryptSensitive(v.vinEncrypted));
            const nextServiceKm =
              v.maintenanceRecords.find((r) => r.nextServiceKm !== null)
                ?.nextServiceKm ?? null;
            const poolConsent = v.consents.find(
              (c) => c.scope === ConsentScope.SERVICE_HISTORY_READ
            );
            const recallConsent = v.consents.find(
              (c) => c.scope === ConsentScope.RECALL_CONTACT
            );
            const marketingConsent = v.consents.find(
              (c) => c.scope === ConsentScope.MARKETING_OPT_IN
            );
            const consentEnabled = poolConsent?.status === ConsentStatus.ACTIVE;
            const recallEnabled = recallConsent?.status === ConsentStatus.ACTIVE;
            const marketingEnabled =
              marketingConsent?.status === ConsentStatus.ACTIVE;

            return (
              <section key={v.id} className="space-y-4">
                {v.plateChangeProposals.map((proposal) => (
                  <PlateChangeAlertCard
                    key={proposal.id}
                    proposalId={proposal.id}
                    vehicleLabel={`${v.brand} ${v.model}`}
                    currentPlate={ownerPlate}
                    proposedPlate={decryptSensitive(proposal.newPlateEncrypted)}
                    serviceName={proposal.proposedByService.name}
                  />
                ))}

                <VehicleHeroCard
                  brand={v.brand}
                  model={v.model}
                  year={v.year}
                  bodyType={v.bodyType}
                  currentKm={v.currentKm}
                  displayPlate={ownerPlate}
                  nextServiceKm={nextServiceKm}
                />

                <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-muted">
                    <Lock className="h-4 w-4 text-digital-green" />
                    Maskeli Şase No
                  </span>
                  <span className="font-mono font-bold text-navy">{maskedVin}</span>
                </div>

                <ConsentToggleCard
                  vehicleId={v.id}
                  initialEnabled={consentEnabled}
                  initialRecallEnabled={recallEnabled}
                  initialMarketingEnabled={marketingEnabled}
                />

                <OwnerDeclarationForm
                  vehicleId={v.id}
                  vehicleLabel={`${v.brand} ${v.model}`}
                  currentKm={v.currentKm}
                  categories={categories}
                  initialExternalPlaceId={idx === 0 ? externalPlaceIdParam : null}
                  initialServiceCenterId={idx === 0 ? serviceIdParam : null}
                  initialServiceCenterName={idx === 0 ? serviceNameParam : null}
                />

                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h3 className="text-sm font-extrabold text-navy">
                    Bakım Geçmişi ({v.maintenanceRecords.length})
                  </h3>

                  {v.maintenanceRecords.length === 0 ? (
                    <p className="mt-2 text-xs font-medium text-slate-muted">
                      Henüz bakım kaydı eklenmemiş.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {v.maintenanceRecords.map((rec) => (
                        <div
                          key={rec.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-cloud px-4 py-3"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-bold text-navy">
                                {rec.title}
                              </p>
                              {rec.kmWarning && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-warn/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-warn">
                                  <AlertTriangle className="h-3 w-3" />
                                  KM Uyarısı
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-medium text-slate-muted">
                              {rec.serviceCenter?.name ?? "Araç Sahibi Beyanı"} •{" "}
                              {rec.kmAtService.toLocaleString("tr-TR")} km •{" "}
                              {rec.performedAt.toLocaleDateString("tr-TR")}
                            </p>
                            {rec.partsSummary && (
                              <p className="mt-0.5 text-xs font-medium text-navy">
                                Parça: {rec.partsSummary}
                              </p>
                            )}
                            <MaintenanceCategoryBadges
                              groups={parseCategoryGroups(rec.categoryItemsJson)}
                            />
                            {rec.invoicePhotoUrl &&
                              canViewOwnInvoice(rec.invoicePhotoUrl) && (
                                <a
                                  href={rec.invoicePhotoUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 inline-block text-[11px] font-bold text-electric underline"
                                >
                                  Fatura Belgesini Gör
                                </a>
                              )}
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-digital-green/15 px-3 py-1 text-xs font-bold text-navy">
                            <CheckCircle2 className="h-3.5 w-3.5 text-digital-green" />
                            {rec.source === "SERVICE_VERIFIED"
                              ? "Servis Onaylı"
                              : "Sahip Beyanı (Kadran+Fatura)"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
