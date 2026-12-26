import { ConsentScope } from "@prisma/client";
import { hashSessionToken } from "@/lib/auth";
import { parseCategoryGroups, type MaintenanceCategoryGroup } from "@/lib/maintenance-categories";
import { prisma } from "@/lib/prisma";

export interface ResolvedApprovalTarget {
  mode: "MAINTENANCE" | "CONSENT_INVITE";
  id: string;
  serviceCenterId: string;
  serviceCenter: {
    id: string;
    name: string;
    city: string;
    district: string;
  };
  vehicle: {
    id: string;
    ownerId: string | null;
    brand: string;
    model: string;
    year: number;
    consents: Array<{
      id: string;
      scope: ConsentScope;
      status: string;
      serviceCenterId: string | null;
    }>;
  };
  title: string;
  description: string | null;
  partsSummary: string | null;
  categoryGroups: MaintenanceCategoryGroup[];
  kmAtService: number;
  kmWarning: boolean;
  odometerPhotoUrl: string | null;
  performedAt: Date;
  nextServiceKm: number | null;
  nextServiceDate: Date | null;
}

export async function resolveApprovalToken(
  rawToken: string
): Promise<ResolvedApprovalTarget | null> {
  if (!rawToken || rawToken.length < 16) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const record = await prisma.maintenanceRecord.findFirst({
    where: {
      approvalTokenHash: tokenHash,
      approvalExpiresAt: { gt: now },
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
  });

  if (record && record.serviceCenter && record.serviceCenterId) {
    return {
      mode: "MAINTENANCE",
      id: record.id,
      serviceCenterId: record.serviceCenterId,
      serviceCenter: record.serviceCenter,
      vehicle: record.vehicle,
      title: record.title,
      description: record.description,
      partsSummary: record.partsSummary,
      categoryGroups: parseCategoryGroups(record.categoryItemsJson),
      kmAtService: record.kmAtService,
      kmWarning: record.kmWarning,
      odometerPhotoUrl: record.odometerPhotoUrl,
      performedAt: record.performedAt,
      nextServiceKm: record.nextServiceKm,
      nextServiceDate: record.nextServiceDate,
    };
  }

  // Fallback: Instant counter consent invite generated from an active WorkOrderSession
  const session = await prisma.workOrderSession.findFirst({
    where: {
      consentTokenHash: tokenHash,
      consentTokenExpiresAt: { gt: now },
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
          currentKm: true,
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
  });

  if (!session) return null;

  return {
    mode: "CONSENT_INVITE",
    id: session.id,
    serviceCenterId: session.serviceCenterId,
    serviceCenter: session.serviceCenter,
    vehicle: session.vehicle,
    title: "Anlık Geçmiş Paylaşım Onayı",
    description:
      "Aracınızın önceki bakım özetinin yalnızca bu servis oturumu süresince paylaşılması için tek tıkla izin verebilirsiniz.",
    partsSummary: null,
    categoryGroups: [],
    kmAtService: session.vehicle.currentKm,
    kmWarning: false,
    odometerPhotoUrl: null,
    performedAt: session.openedAt,
    nextServiceKm: null,
    nextServiceDate: null,
  };
}
