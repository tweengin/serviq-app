import Link from "next/link";
import { revalidatePath } from "next/cache";
import {
  Building2,
  CalendarPlus,
  CheckCircle2,
  FileSearch,
  Plus,
  ShieldAlert,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";
import { ProApprovalStatus, ServiceTier, UserRole } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { LogoutButton } from "@/components/auth/LogoutButton";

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

async function toggleInsuranceActive(formData: FormData) {
  "use server";
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const id = String(formData.get("id") ?? "");
  const nextActive = formData.get("nextActive") === "true";
  if (!id) return;

  await prisma.insuranceCompany.update({
    where: { id },
    data: { isActive: nextActive },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_INSURANCE_TOGGLED",
    targetType: "InsuranceCompany",
    targetId: id,
    metadata: { isActive: nextActive },
  });

  revalidatePath("/admin");
}

async function createInsuranceCompany(formData: FormData) {
  "use server";
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, "_");

  if (name.length < 2 || code.length < 2) return;

  const created = await prisma.insuranceCompany.upsert({
    where: { code },
    update: { name, isActive: true },
    create: { name, code, offersKasko: true, offersTrafik: true, isActive: true },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_INSURANCE_UPSERTED",
    targetType: "InsuranceCompany",
    targetId: created.id,
    metadata: { name, code },
  });

  revalidatePath("/admin");
}

async function toggleCategoryActive(formData: FormData) {
  "use server";
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const id = String(formData.get("id") ?? "");
  const nextActive = formData.get("nextActive") === "true";
  if (!id) return;

  await prisma.maintenanceCategory.update({
    where: { id },
    data: { isActive: nextActive },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_CATEGORY_TOGGLED",
    targetType: "MaintenanceCategory",
    targetId: id,
    metadata: { isActive: nextActive },
  });

  revalidatePath("/admin");
}

async function createMaintenanceCategory(formData: FormData) {
  "use server";
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-");
  const kmRaw = Number(formData.get("defaultIntervalKm") ?? 0);
  const monthsRaw = Number(formData.get("defaultIntervalMonths") ?? 0);

  if (name.length < 2 || slug.length < 2) return;

  const created = await prisma.maintenanceCategory.upsert({
    where: { slug },
    update: {
      name,
      defaultIntervalKm: kmRaw > 0 ? kmRaw : null,
      defaultIntervalMonths: monthsRaw > 0 ? monthsRaw : null,
      isActive: true,
    },
    create: {
      name,
      slug,
      defaultIntervalKm: kmRaw > 0 ? kmRaw : null,
      defaultIntervalMonths: monthsRaw > 0 ? monthsRaw : null,
      sortOrder: 99,
      isActive: true,
    },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_CATEGORY_UPSERTED",
    targetType: "MaintenanceCategory",
    targetId: created.id,
    metadata: { name, slug },
  });

  revalidatePath("/admin");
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
  ] = await Promise.all([
    prisma.serviceCenter.findMany({
      include: { owner: { select: { fullName: true, phone: true, email: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count(),
    prisma.insuranceCompany.findMany({ orderBy: { name: "asc" } }),
    prisma.maintenanceCategory.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.vehicleConsent.count(),
    prisma.recallRequest.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
  ]);

  return (
    <div className="min-h-screen bg-cloud text-navy">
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

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/panel"
              className="inline-flex min-h-12 items-center rounded-xl bg-navy-light px-3 text-xs font-bold text-slate-200 transition hover:bg-electric hover:text-white sm:px-3.5"
            >
              Araç Paneli
            </Link>
            <Link
              href="/servis"
              className="inline-flex min-h-12 items-center rounded-xl bg-navy-light px-3 text-xs font-bold text-slate-200 transition hover:bg-electric hover:text-white sm:px-3.5"
            >
              Servis Portalı
            </Link>
            <LogoutButton variant="dark" compactOnMobile />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-electric/10 px-3 py-1 text-xs font-bold text-electric">
            <ShieldAlert className="h-4 w-4" />
            Süper Admin
          </span>
          <h1 className="mt-2 text-2xl font-extrabold text-navy">
            SERVIQ Süper Admin Yönetimi
          </h1>
          <p className="text-sm font-medium text-slate-muted">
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
            { label: "Geri Çağırma", value: recallCount, icon: Sparkles },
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
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-navy">
            Servis Onayı, Manuel PRO &amp; Deneme Uzatma
          </h2>
          <div className="mt-4 space-y-4">
            {serviceCenters.map((sc) => (
              <div
                key={sc.id}
                className="space-y-3 rounded-2xl border border-slate-200 bg-cloud p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-extrabold text-navy">
                        {sc.name}
                      </p>
                      <span className="rounded-full bg-electric/10 px-2.5 py-0.5 text-xs font-bold text-electric">
                        {sc.tier} • {sc.proStatus}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          sc.isVerified
                            ? "bg-digital-green/15 text-navy"
                            : "bg-amber-warn/15 text-amber-warn"
                        }`}
                      >
                        {sc.isVerified ? "Onaylı Servis" : "Onay Bekliyor"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-slate-muted">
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
                        className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-navy hover:border-electric"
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
                        className="min-h-12 rounded-xl bg-digital-green px-4 text-xs font-bold text-white"
                      >
                        Pro Onayla
                      </button>
                      <button
                        type="submit"
                        name="proStatus"
                        value={ProApprovalStatus.TRIAL}
                        className="min-h-12 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy"
                      >
                        90 Gün Deneme
                      </button>
                      <button
                        type="submit"
                        name="proStatus"
                        value={ProApprovalStatus.EXPIRED}
                        className="min-h-12 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-muted hover:text-red-600"
                      >
                        Basic&apos;e Düşür
                      </button>
                    </form>
                  </div>
                </div>

                {/* Manual PRO Date / Extension */}
                <form
                  action={setManualProUntil}
                  className="flex flex-wrap items-center gap-2 border-t border-slate-200/80 pt-3"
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
                    className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-navy hover:border-electric"
                  >
                    +30 Gün
                  </button>
                  <button
                    type="submit"
                    name="extendDays"
                    value="90"
                    className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-navy hover:border-electric"
                  >
                    +90 Gün
                  </button>
                  <input
                    type="date"
                    name="manualProUntil"
                    className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-navy"
                  />
                  <button
                    type="submit"
                    className="min-h-10 rounded-lg bg-electric px-3.5 text-xs font-bold text-white"
                  >
                    Tarihi Tanımla
                  </button>
                </form>
              </div>
            ))}
          </div>
        </section>

        {/* Insurance & Maintenance Categories Management */}
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Insurance Companies */}
          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-extrabold text-navy">
              Sigorta / Kasko Firmaları ({insuranceCompanies.length})
            </h2>

            <form
              action={createInsuranceCompany}
              className="grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              <input
                type="text"
                name="name"
                required
                placeholder="Firma Adı"
                className="min-h-12 rounded-xl border border-slate-300 px-3 text-xs font-semibold"
              />
              <input
                type="text"
                name="code"
                required
                placeholder="KOD (Örn. ZURICH)"
                className="min-h-12 rounded-xl border border-slate-300 px-3 font-mono text-xs font-bold uppercase"
              />
              <button
                type="submit"
                className="inline-flex min-h-12 items-center justify-center gap-1 rounded-xl bg-electric px-4 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                Ekle
              </button>
            </form>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {insuranceCompanies.map((ins) => (
                <div
                  key={ins.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-cloud px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-navy">{ins.name}</span>
                    <span className="ml-2 font-mono text-[11px] text-slate-muted">
                      {ins.code}
                    </span>
                  </div>
                  <form action={toggleInsuranceActive}>
                    <input type="hidden" name="id" value={ins.id} />
                    <input
                      type="hidden"
                      name="nextActive"
                      value={String(!ins.isActive)}
                    />
                    <button
                      type="submit"
                      className={`min-h-9 rounded-lg px-3 font-bold ${
                        ins.isActive
                          ? "bg-digital-green/15 text-navy"
                          : "bg-slate-200 text-slate-muted"
                      }`}
                    >
                      {ins.isActive ? "Aktif" : "Pasif"}
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </div>

          {/* Maintenance Categories */}
          <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-extrabold text-navy">
              Standart Bakım Kategorileri ({categories.length})
            </h2>

            <form
              action={createMaintenanceCategory}
              className="grid grid-cols-2 gap-2"
            >
              <input
                type="text"
                name="name"
                required
                placeholder="Kategori Adı"
                className="min-h-12 rounded-xl border border-slate-300 px-3 text-xs font-semibold"
              />
              <input
                type="text"
                name="slug"
                required
                placeholder="slug (ornek-bakim)"
                className="min-h-12 rounded-xl border border-slate-300 px-3 font-mono text-xs font-semibold"
              />
              <input
                type="number"
                name="defaultIntervalKm"
                placeholder="Varsayılan KM"
                className="min-h-12 rounded-xl border border-slate-300 px-3 text-xs font-semibold"
              />
              <button
                type="submit"
                className="inline-flex min-h-12 items-center justify-center gap-1 rounded-xl bg-navy px-4 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                Kategori Ekle
              </button>
            </form>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-cloud px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-navy">{cat.name}</p>
                    <p className="text-[11px] text-slate-muted">
                      {cat.slug}
                      {cat.defaultIntervalKm
                        ? ` • ${cat.defaultIntervalKm.toLocaleString("tr-TR")} km`
                        : ""}
                    </p>
                  </div>
                  <form action={toggleCategoryActive}>
                    <input type="hidden" name="id" value={cat.id} />
                    <input
                      type="hidden"
                      name="nextActive"
                      value={String(!cat.isActive)}
                    />
                    <button
                      type="submit"
                      className={`min-h-9 rounded-lg px-3 font-bold ${
                        cat.isActive
                          ? "bg-digital-green/15 text-navy"
                          : "bg-slate-200 text-slate-muted"
                      }`}
                    >
                      {cat.isActive ? "Aktif" : "Pasif"}
                    </button>
                  </form>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* AuditLogs */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <FileSearch className="h-5 w-5 text-electric" />
            <h2 className="text-lg font-extrabold text-navy">
              Denetim Kayıtları
            </h2>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-muted">
                  <th className="py-2 pr-3 font-bold">Zaman</th>
                  <th className="py-2 pr-3 font-bold">İşlem</th>
                  <th className="py-2 pr-3 font-bold">Rol</th>
                  <th className="py-2 pr-3 font-bold">Hedef</th>
                  <th className="py-2 font-bold">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-slate-muted">
                      {log.createdAt.toLocaleString("tr-TR")}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-navy">
                      {log.action}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-electric">
                      {log.actorRole}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-muted">
                      {log.targetType}:{log.targetId.slice(0, 12)}
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-muted">
                      {log.metadataJson ? JSON.stringify(log.metadataJson) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
