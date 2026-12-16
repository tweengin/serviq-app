import "server-only";
import { ConsentScope, ConsentStatus } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { hashSessionToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Claims an unclaimed vehicle (`ownerId === null`) when the owner signs up
 * or logs in via a service-provided `/onay/[token]` approval link.
 */
export async function claimVehicleByApprovalToken(input: {
  token: string;
  userId: string;
  grantConsents?: boolean;
}): Promise<{ claimed: boolean; vehicleId?: string }> {
  const cleanToken = input.token.trim();
  if (cleanToken.length < 16) return { claimed: false };

  const approvalTokenHash = hashSessionToken(cleanToken);
  const record = await prisma.maintenanceRecord.findFirst({
    where: {
      approvalTokenHash,
      approvalExpiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      serviceCenterId: true,
      vehicle: {
        select: {
          id: true,
          ownerId: true,
        },
      },
    },
  });

  if (!record || record.vehicle.ownerId !== null) {
    return { claimed: false };
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.vehicle.updateMany({
      where: { id: record.vehicle.id, ownerId: null },
      data: { ownerId: input.userId },
    });

    if (updated.count === 0) return;

    if (input.grantConsents) {
      await tx.vehicleConsent.create({
        data: {
          vehicleId: record.vehicle.id,
          grantedByUserId: input.userId,
          scope: ConsentScope.SERVICE_HISTORY_READ,
          status: ConsentStatus.ACTIVE,
        },
      });

      if (record.serviceCenterId) {
        await tx.vehicleConsent.create({
          data: {
            vehicleId: record.vehicle.id,
            grantedByUserId: input.userId,
            serviceCenterId: record.serviceCenterId,
            scope: ConsentScope.RECALL_CONTACT,
            status: ConsentStatus.ACTIVE,
          },
        });
      }
    }
  });

  await writeAuditLog({
    actorUserId: input.userId,
    actorRole: "OWNER",
    action: "VEHICLE_CLAIMED_VIA_APPROVAL_TOKEN",
    targetType: "Vehicle",
    targetId: record.vehicle.id,
    metadata: {
      maintenanceRecordId: record.id,
      grantConsents: Boolean(input.grantConsents),
    },
  });

  return { claimed: true, vehicleId: record.vehicle.id };
}
