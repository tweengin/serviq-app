import Link from "next/link";
import { revalidatePath } from "next/cache";
import {
  Building2,
  CalendarPlus,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";
import {
  OwnershipClaimStatus,
  ProApprovalStatus,
  ServiceTier,
  UserRole,
} from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { decryptSensitive } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { AdminCatalogManager } from "@/components/admin/AdminCatalogManager";
import { AdminAnnouncementManager } from "@/components/admin/AdminAnnouncementManager";
import { AdminAuditLogPanel } from "@/components/admin/AdminAuditLogPanel";
import { AdminOwnershipClaimsPanel } from "@/components/admin/AdminOwnershipClaimsPanel";

async function updateServiceProStatus(formData: FormData) {
  "use server";
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);

  const serviceId = String(formData.get("serviceId") ?? "");
  const nextStatus = String(formData.get("proStatus") ?? "") as ProApprovalStatus;

  if (!serviceId || !Object.values(ProApprovalStatus).includes(nextStatus)) {
    return;
  }

  const nextTier =
    nextStatus === ProApprovalStatus.ACTIVE ||
    nextStatus === ProApprovalStatus.TRIAL
      ? ServiceTier.PRO
      : ServiceTier.BASIC;

  await prisma.serviceCenter.update({
    where: { id: serviceId },
    data: {
      proStatus: nextStatus,
      tier: nextTier,
      trialEndsAt:
        nextStatus === ProApprovalStatus.TRIAL
          ? new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
          : undefined,
      manualProUntil:
        nextStatus === ProApprovalStatus.EXPIRED ? null : undefined,
    },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_SERVICE_TIER_UPDATED",
    targetType: "ServiceCenter",
    targetId: serviceId,
    metadata: { proStatus: nextStatus, tier: nextTier },
  });

  revalidatePath("/admin");
  revalidatePath("/servis");
  revalidatePath("/servisler");
}

async function toggleServiceVerification(formData: FormData) {
  "use server";
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const serviceId = String(formData.get("serviceId") ?? "");
  const nextVerified = formData.get("nextVerified") === "true";

  if (!serviceId) return;

  await prisma.serviceCenter.update({
    where: { id: serviceId },
    data: { isVerified: nextVerified },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: nextVerified ? "ADMIN_SERVICE_VERIFIED" : "ADMIN_SERVICE_UNVERIFIED",
    targetType: "ServiceCenter",
    targetId: serviceId,
  });

  revalidatePath("/admin");
  revalidatePath("/servisler");
}

async function setManualProUntil(formData: FormData) {
  "use server";
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const serviceId = String(formData.get("serviceId") ?? "");
  const extendDaysRaw = formData.get("extendDays");
  const dateRaw = String(formData.get("manualProUntil") ?? "").trim();

  if (!serviceId) return;

  let targetDate: Date | null = null;
  if (extendDaysRaw) {
    const days = Number(extendDaysRaw);
    if (Number.isFinite(days) && days > 0) {
      targetDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    }
  } else if (dateRaw) {
    const parsed = new Date(`${dateRaw}T23:59:59Z`);
    if (!Number.isNaN(parsed.getTime())) {
      targetDate = parsed;
    }
  }

  if (!targetDate) return;

  await prisma.serviceCenter.update({
    where: { id: serviceId },
    data: {
      tier: ServiceTier.PRO,
      proStatus: ProApprovalStatus.ACTIVE,
      manualProUntil: targetDate,
    },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_MANUAL_PRO_GRANTED",
    targetType: "ServiceCenter",
    targetId: serviceId,
    metadata: { manualProUntil: targetDate.toISOString() },
  });

  revalidatePath("/admin");
  revalidatePath("/servis");
  revalidatePath("/servisler");
}

export default async function AdminPage() {
  const user = await requireUser([UserRole.PLATFORM_ADMIN]);

  const [
    serviceCenters,
    usersCount,
    insuranceCompanies,
    categories,
    consentCount,
    recallCount,
    auditLogs,
    announcements,
    ownershipClaims,
  ] = await Promise.all([
    prisma.serviceCenter.findMany({
      include: { owner: { select: { fullName: true, phone: true, email: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count(),
    prisma.insuranceCompany.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { servicePartners: true } } },
    }),
    prisma.maintenanceCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { maintenanceRecords: true } } },
    }),
    prisma.vehicleConsent.count(),
    prisma.recallRequest.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.siteAnnouncement.findMany({
      orderBy: { createdAt: "desc" },
    }),
    prisma.ownershipClaimRequest.findMany({
      where: {
        status: {
          in: [
            OwnershipClaimStatus.PENDING,
            OwnershipClaimStatus.DISPUTED_BY_OWNER,
          ],
        },
      },
      include: {
        vehicle: {
          select: {
            brand: true,
            model: true,
            year: true,
            plateEncrypted: true,
            owner: { select: { fullName: true } },
          },
        },
        claimantUser: { select: { fullName: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-cloud text-navy">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            <Link href="/" className="shrink-0">
              <span className="sm:hidden">
                <ServiqLogo variant="dark" size="sm" />
              </span>
              <span className="hidden sm:inline-flex">
                <ServiqLogo variant="dark" size="md" showTagline />
              </span>
            </Link>
            <div className="min-w-0 border-l border-white/15 pl-2.5 sm:hidden">
              <p className="truncate text-xs font-extrabold text-white">
                {user.fullName}
              </p>
              <p className="truncate text-[10px] font-bold text-[#FF4D4F]">
                Süper Admin
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href="/panel"
              className="inline-flex min-h-11 items-center rounded-xl bg-navy-light px-2.5 text-[11px] font-bold text-slate-200 transition hover:bg-electric hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6] sm:min-h-12 sm:px-3.5 sm:text-xs"
            >
              <span className="sm:hidden">Panel</span>
              <span className="hidden sm:inline">Araç Paneli</span>
            </Link>
            <Link
              href="/servis"
              className="inline-flex min-h-11 items-center rounded-xl bg-navy-light px-2.5 text-[11px] font-bold text-slate-200 transition hover:bg-electric hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6] sm:min-h-12 sm:px-3.5 sm:text-xs"
            >
              <span className="sm:hidden">Servis</span>
              <span className="hidden sm:inline">Servis Portalı</span>
            </Link>
            <LogoutButton variant="dark" compactOnMobile />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-electric">
            <ShieldAlert className="h-3.5 w-3.5" />
            Süper Admin
          </p>
          <h1 className="mt-1.5 break-words text-2xl font-extrabold text-navy">
            SERVIQ Süper Admin Yönetimi
          </h1>
          <p className="break-words text-sm font-medium text-slate-muted">
            Oturum: {user.fullName} • Servis onayları, manuel PRO süresi, sigorta
            &amp; kategori yönetimi ve denetim logları.
          </p>
        </div>

        {/* Summary Stats */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Kullanıcı", value: usersCount, icon: Users },
            { label: "Servis", value: serviceCenters.length, icon: Wrench },
            {
              label: "Sigorta Firması",
              value: insuranceCompanies.length,
              icon: Building2,
            },
            {
              label: "Bakım Kategorisi",
              value: categories.length,
              icon: CheckCircle2,
            },
            { label: "Paylaşım İzni", value: consentCount, icon: ShieldAlert },
            { label: "Bakım Hatırlatma", value: recallCount, icon: Sparkles },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <Icon className="h-4 w-4 text-electric" />
                <p className="mt-2 text-2xl font-extrabold text-navy">
                  {stat.value}
                </p>
                <p className="text-xs font-semibold text-slate-muted">
                  {stat.label}
                </p>
              </div>
            );
          })}
        </section>

        {/* Service Centers, Verification & manualProUntil */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-extrabold text-navy">
            Servis Onayı, Manuel PRO &amp; Deneme Uzatma
          </h2>
          {serviceCenters.length === 0 ? (
            <p className="mt-4 border-t border-slate-100 pt-4 text-xs font-medium text-slate-muted">
              Henüz kayıtlı servis bulunmuyor.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
              {serviceCenters.map((sc) => (
                <div key={sc.id} className="space-y-3 py-5 first:pt-4 last:pb-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-base font-extrabold text-navy">
                          {sc.name}
                        </p>
                        <span className="shrink-0 rounded-full bg-electric/10 px-2.5 py-0.5 text-xs font-bold text-electric">
                          {sc.tier} • {sc.proStatus}
                        </span>
                        <span
                          className={`shrink-0 text-xs font-bold ${
                            sc.isVerified
                              ? "text-digital-green"
                              : "text-amber-warn"
                          }`}
                        >
                          {sc.isVerified ? "Onaylı Servis" : "Onay Bekliyor"}
                        </span>
                      </div>
                      <p className="mt-0.5 break-words text-xs font-medium text-slate-muted">
                        {sc.district}, {sc.city} • Yetkili: {sc.owner.fullName} (
                        {sc.owner.phone ?? sc.owner.email ?? "—"})
                      </p>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs font-semibold">
                        {sc.trialEndsAt && (
                          <span className="text-amber-warn">
                            Deneme Bitiş:{" "}
                            {sc.trialEndsAt.toLocaleDateString("tr-TR")}
                          </span>
                        )}
                        {sc.manualProUntil && (
                          <span className="text-electric">
                            Manuel PRO Bitiş:{" "}
                            {sc.manualProUntil.toLocaleDateString("tr-TR")}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Verify & Tier Actions */}
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={toggleServiceVerification}>
                        <input type="hidden" name="serviceId" value={sc.id} />
                        <input
                          type="hidden"
                          name="nextVerified"
                          value={String(!sc.isVerified)}
                        />
                        <button
                          type="submit"
                          className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-navy transition hover:border-electric focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                        >
                          {sc.isVerified ? "Onayı Kaldır" : "Servisi Onayla"}
                        </button>
                      </form>

                      <form
                        action={updateServiceProStatus}
                        className="flex flex-wrap gap-2"
                      >
                        <input type="hidden" name="serviceId" value={sc.id} />
                        <button
                          type="submit"
                          name="proStatus"
                          value={ProApprovalStatus.ACTIVE}
                          className="min-h-12 rounded-xl bg-digital-green px-4 text-xs font-bold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                        >
                          Pro Onayla
                        </button>
                        <button
                          type="submit"
                          name="proStatus"
                          value={ProApprovalStatus.TRIAL}
                          className="min-h-12 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy transition hover:border-electric focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                        >
                          90 Gün Deneme
                        </button>
                        <button
                          type="submit"
                          name="proStatus"
                          value={ProApprovalStatus.EXPIRED}
                          className="min-h-12 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-muted transition hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                        >
                          Basic&apos;e Düşür
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Manual PRO Date / Extension */}
                  <form
                    action={setManualProUntil}
                    className="flex flex-wrap items-center gap-2 pt-1"
                  >
                    <input type="hidden" name="serviceId" value={sc.id} />
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy">
                      <CalendarPlus className="h-4 w-4 text-electric" />
                      Manuel PRO / Uzatma:
                    </span>
                    <button
                      type="submit"
                      name="extendDays"
                      value="30"
                      className="min-h-10 rounded-lg border border-slate-200 bg-cloud px-3 text-xs font-bold text-navy transition hover:border-electric focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                    >
                      +30 Gün
                    </button>
                    <button
                      type="submit"
                      name="extendDays"
                      value="90"
                      className="min-h-10 rounded-lg border border-slate-200 bg-cloud px-3 text-xs font-bold text-navy transition hover:border-electric focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                    >
                      +90 Gün
                    </button>
                    <input
                      type="date"
                      name="manualProUntil"
                      className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-navy focus:border-electric focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                    />
                    <button
                      type="submit"
                      className="min-h-10 rounded-lg bg-electric px-3.5 text-xs font-bold text-white transition hover:bg-electric-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2457E6]"
                    >
                      Tarihi Tanımla
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Admin Ownership Claims & Plate Collision Resolution */}
        <AdminOwnershipClaimsPanel
          initialClaims={ownershipClaims.map((c) => ({
            id: c.id,
            reason: c.reason,
            status: c.status,
            vehicleLabel: `${c.vehicle.year} ${c.vehicle.brand} ${c.vehicle.model}`,
            currentPlate: decryptSensitive(c.vehicle.plateEncrypted),
            requestedPlate: decryptSensitive(c.requestedPlateEncrypted),
            requestedVehicleLabel:
              c.requestedBrand && c.requestedModel
                ? `${c.requestedYear ?? ""} ${c.requestedBrand} ${c.requestedModel}`.trim()
                : null,
            claimantName: c.claimantUser.fullName,
            currentOwnerName: c.vehicle.owner?.fullName ?? null,
            proofPhotoUrl: c.proofPhotoUrl,
            note: c.note,
            createdAt: c.createdAt.toISOString(),
          }))}
        />

        {/* Insurance & Maintenance Categories Management (Full CRUD + Auto-Archive) */}
        <AdminCatalogManager
          categories={categories.map((c) => ({
            id: c.id,
            parentId: c.parentId,
            slug: c.slug,
            name: c.name,
            defaultIntervalKm: c.defaultIntervalKm,
            allowFreeText: c.allowFreeText,
            sortOrder: c.sortOrder,
            isActive: c.isActive,
            recordsCount: c._count.maintenanceRecords,
          }))}
          insuranceCompanies={insuranceCompanies.map((ins) => ({
            id: ins.id,
            name: ins.name,
            code: ins.code,
            offersKasko: ins.offersKasko,
            offersTrafik: ins.offersTrafik,
            isActive: ins.isActive,
            partnersCount: ins._count.servicePartners,
          }))}
        />

        {/* Admin Pop-up Announcement / Campaign Manager */}
        <AdminAnnouncementManager
          initialAnnouncements={announcements.map((a) => ({
            id: a.id,
            badge: a.badge,
            title: a.title,
            body: a.body,
            ctaLabel: a.ctaLabel,
            ctaUrl: a.ctaUrl,
            imageUrl: a.imageUrl,
            audience: a.audience,
            isActive: a.isActive,
            updatedAt: a.updatedAt.toISOString(),
          }))}
        />

        {/* Daily Collapsible AuditLogs */}
        <AdminAuditLogPanel
          logs={auditLogs.map((log) => ({
            id: log.id,
            action: log.action,
            actorRole: log.actorRole,
            targetType: log.targetType,
            targetId: log.targetId,
            metadataText: log.metadataJson ? JSON.stringify(log.metadataJson) : "—",
            createdAt: log.createdAt.toISOString(),
          }))}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
