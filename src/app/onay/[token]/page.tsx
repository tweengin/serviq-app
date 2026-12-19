import Link from "next/link";
import { ConsentScope, ConsentStatus, UserRole } from "@prisma/client";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { getCurrentUser, hashSessionToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ServiqLogo } from "@/components/brand/ServiqLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { CustomerApprovalClient } from "@/components/approval/CustomerApprovalClient";
import { parseCategoryGroups } from "@/lib/maintenance-categories";

export default async function CustomerApprovalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const approvalTokenHash = token.length >= 16 ? hashSessionToken(token) : "";
  const currentUser = await getCurrentUser();

  const record = approvalTokenHash
    ? await prisma.maintenanceRecord.findFirst({
        where: {
          approvalTokenHash,
          approvalExpiresAt: { gt: new Date() },
        },
        include: {
          serviceCenter: {
            select: { id: true, name: true, city: true, district: true },
          },
          vehicle: {
            select: {
              id: true,
              ownerId: true,
              brand: true,
              model: true,
              year: true,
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
            },
          },
        },
      })
    : null;

  const historyConsent = record?.vehicle.consents.find(
    (c) => c.scope === ConsentScope.SERVICE_HISTORY_READ
  );
  const recallConsent = record?.vehicle.consents.find(
    (c) =>
      c.scope === ConsentScope.RECALL_CONTACT &&
      c.serviceCenterId === record.serviceCenterId
  );
  const marketingConsent = record?.vehicle.consents.find(
    (c) =>
      c.scope === ConsentScope.MARKETING_OPT_IN &&
      c.serviceCenterId === record.serviceCenterId
  );
  const isUnclaimed = record ? record.vehicle.ownerId === null : false;
  const canManageConsents = record
    ? isUnclaimed
      ? Boolean(currentUser && currentUser.role !== UserRole.SERVICE_ADMIN)
      : Boolean(
          currentUser &&
            (currentUser.id === record.vehicle.ownerId ||
              currentUser.role === UserRole.PLATFORM_ADMIN)
        )
    : false;

  return (
    <div className="flex min-h-screen flex-col bg-cloud text-navy">
      <header className="border-b border-white/10 bg-navy text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="shrink-0">
            <ServiqLogo variant="dark" size="sm" />
          </Link>
          <Link
            href="/giris"
            className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
            Panele Gir
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        {!record || !record.serviceCenter ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-warn" />
            <h1 className="mt-3 text-xl font-extrabold text-navy">
              Onay Bağlantısı Geçersiz veya Süresi Dolmuş
            </h1>
            <p className="mt-1 text-sm font-medium text-slate-muted">
              Bu dijital onay linkinin 7 günlük geçerlilik süresi dolmuş
              olabilir. Aracınızın tüm geçmişini görmek için hesabınıza giriş
              yapın.
            </p>
            <Link
              href="/giris"
              className="mt-5 inline-flex min-h-12 items-center justify-center rounded-xl bg-electric px-6 text-sm font-bold text-white"
            >
              SERVIQ&apos;ya Giriş Yap
            </Link>
          </div>
        ) : (
          <CustomerApprovalClient
            token={token}
            initial={{
              serviceName: record.serviceCenter.name,
              serviceLocation: `${record.serviceCenter.district}, ${record.serviceCenter.city}`,
              vehicleBrand: record.vehicle.brand,
              vehicleModel: record.vehicle.model,
              vehicleYear: record.vehicle.year,
              title: record.title,
              description: record.description,
              partsSummary: record.partsSummary,
              categoryGroups: parseCategoryGroups(record.categoryItemsJson),
              kmAtService: record.kmAtService,
              kmWarning: record.kmWarning,
              odometerPhotoUrl: canManageConsents ? record.odometerPhotoUrl : null,
              performedAt: record.performedAt.toISOString(),
              nextServiceKm: record.nextServiceKm,
              nextServiceDate: record.nextServiceDate?.toISOString() ?? null,
              isUnclaimed,
              isLoggedIn: Boolean(currentUser),
              canManageConsents,
              shareHistoryConsent:
                historyConsent?.status === ConsentStatus.ACTIVE,
              recallContactConsent:
                recallConsent?.status === ConsentStatus.ACTIVE,
              marketingOptInConsent:
                marketingConsent?.status === ConsentStatus.ACTIVE,
            }}
          />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
