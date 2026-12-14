import "server-only";
import {
  ConsentScope,
  ConsentStatus,
  ProApprovalStatus,
  ServiceTier,
  WorkOrderStatus,
  type ServiceCenter,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { StudioBodyType } from "@/lib/vehicle-catalog";

export const WORK_ORDER_TTL_HOURS = 4;

export interface ZeroKnowledgeMaintenanceItem {
  id: string;
  title: string;
  description: string | null;
  partsSummary: string | null;
  kmAtService: number;
  kmWarning: boolean;
  source: "SERVICE_VERIFIED" | "OWNER_DECLARATION";
  performedAt: string;
  nextServiceKm: number | null;
  isOwnServiceRecord: boolean;
  serviceLabel: string;
}

export interface ZeroKnowledgeSessionView {
  sessionId: string;
  openedAt: string;
  expiresAt: string;
  vehicle: {
    id: string;
    brand: string;
    model: string;
    year: number;
    bodyType: StudioBodyType;
    currentKm: number;
    nextServiceKm: number | null;
  };
  isProActive: boolean;
  hasOwnerConsent: boolean;
  visibleRecords: ZeroKnowledgeMaintenanceItem[];
  lockedOtherRecordsCount: number;
  lockReason: "BASIC_TIER" | "NO_OWNER_CONSENT" | null;
}

export function isServiceProActive(serviceCenter: ServiceCenter): boolean {
  if (
    serviceCenter.manualProUntil !== null &&
    serviceCenter.manualProUntil.getTime() > Date.now()
  ) {
    return true;
  }
  if (serviceCenter.tier !== ServiceTier.PRO) {
    return false;
  }
  if (serviceCenter.proStatus === ProApprovalStatus.ACTIVE) {
    return true;
  }
  if (
    serviceCenter.proStatus === ProApprovalStatus.TRIAL &&
    serviceCenter.trialEndsAt !== null &&
    serviceCenter.trialEndsAt.getTime() > Date.now()
  ) {
    return true;
  }
  return false;
}

export async function expireStaleWorkOrders(serviceCenterId: string): Promise<void> {
  await prisma.workOrderSession.updateMany({
    where: {
      serviceCenterId,
      status: WorkOrderStatus.ACTIVE,
      expiresAt: { lte: new Date() },
    },
    data: {
      status: WorkOrderStatus.EXPIRED,
      closedAt: new Date(),
    },
  });
}

/**
 * Zero-Knowledge projection: NEVER selects or exposes vinEncrypted, plateEncrypted,
 * vinHash, plateHash, or owner PII. For BASIC services or unconsented vehicles,
 * other services' record details are NEVER serialized—only lockedOtherRecordsCount.
 */
export async function buildZeroKnowledgeSessionView(
  sessionId: string,
  serviceCenter: ServiceCenter
): Promise<ZeroKnowledgeSessionView | null> {
  const session = await prisma.workOrderSession.findFirst({
    where: {
      id: sessionId,
      serviceCenterId: serviceCenter.id,
      status: WorkOrderStatus.ACTIVE,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      openedAt: true,
      expiresAt: true,
      vehicle: {
        select: {
          id: true,
          brand: true,
          model: true,
          year: true,
          bodyType: true,
          currentKm: true,
          consents: {
            where: {
              scope: ConsentScope.SERVICE_HISTORY_READ,
              status: ConsentStatus.ACTIVE,
            },
            take: 1,
            select: { id: true },
          },
          maintenanceRecords: {
            orderBy: { performedAt: "desc" },
            select: {
              id: true,
              serviceCenterId: true,
              title: true,
              description: true,
              partsSummary: true,
              kmAtService: true,
              kmWarning: true,
              source: true,
              performedAt: true,
              nextServiceKm: true,
            },
          },
        },
      },
    },
  });

  if (!session) return null;

  const isPro = isServiceProActive(serviceCenter);
  const hasOwnerConsent = session.vehicle.consents.length > 0;
  const allRecords = session.vehicle.maintenanceRecords;

  const ownRecords = allRecords.filter(
    (r) => r.serviceCenterId === serviceCenter.id
  );
  const otherRecords = allRecords.filter(
    (r) => r.serviceCenterId !== serviceCenter.id
  );

  let selectedRecords = ownRecords;
  let lockedOtherRecordsCount = otherRecords.length;
  let lockReason: ZeroKnowledgeSessionView["lockReason"] = null;

  if (isPro && hasOwnerConsent) {
    selectedRecords = allRecords;
    lockedOtherRecordsCount = 0;
    lockReason = null;
  } else if (!isPro && otherRecords.length > 0) {
    lockReason = "BASIC_TIER";
  } else if (isPro && !hasOwnerConsent && otherRecords.length > 0) {
    lockReason = "NO_OWNER_CONSENT";
  }

  const nextServiceKm =
    selectedRecords.find((r) => r.nextServiceKm !== null)?.nextServiceKm ?? null;

  return {
    sessionId: session.id,
    openedAt: session.openedAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    vehicle: {
      id: session.vehicle.id,
      brand: session.vehicle.brand,
      model: session.vehicle.model,
      year: session.vehicle.year,
      bodyType: session.vehicle.bodyType,
      currentKm: session.vehicle.currentKm,
      nextServiceKm,
    },
    isProActive: isPro,
    hasOwnerConsent,
    visibleRecords: selectedRecords.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      partsSummary: r.partsSummary,
      kmAtService: r.kmAtService,
      kmWarning: r.kmWarning,
      source: r.source,
      performedAt: r.performedAt.toISOString(),
      nextServiceKm: r.nextServiceKm,
      isOwnServiceRecord: r.serviceCenterId === serviceCenter.id,
      serviceLabel:
        r.serviceCenterId === serviceCenter.id
          ? serviceCenter.name
          : r.source === "SERVICE_VERIFIED"
          ? "Yetkili Ağ Servisi"
          : "Araç Sahibi Beyanı",
    })),
    lockedOtherRecordsCount,
    lockReason,
  };
}

export async function listActiveZeroKnowledgeSessions(
  serviceCenter: ServiceCenter
): Promise<ZeroKnowledgeSessionView[]> {
  await expireStaleWorkOrders(serviceCenter.id);

  const activeRows = await prisma.workOrderSession.findMany({
    where: {
      serviceCenterId: serviceCenter.id,
      status: WorkOrderStatus.ACTIVE,
      expiresAt: { gt: new Date() },
    },
    orderBy: { openedAt: "desc" },
    select: { id: true },
  });

  const views = await Promise.all(
    activeRows.map((row) => buildZeroKnowledgeSessionView(row.id, serviceCenter))
  );

  return views.filter((v): v is ZeroKnowledgeSessionView => v !== null);
}
