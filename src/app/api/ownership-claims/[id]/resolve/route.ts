import { NextResponse } from "next/server";
import {
  ConsentStatus,
  LegalConsentType,
  OwnershipClaimReason,
  OwnershipClaimStatus,
  PlateChangeStatus,
  UserRole,
} from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { computeHmacHash, encryptSensitive } from "@/lib/crypto";
import {
  extractRequestMeta,
  recordLegalConsentsBatch,
} from "@/lib/legal-consent";
import { prisma } from "@/lib/prisma";

const resolveSchema = z.object({
  action: z.enum(["approve", "reject"]),
  resolutionNote: z.string().trim().max(400).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Geçersiz talep ID." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = resolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz işlem bilgisi." },
      { status: 400 }
    );
  }

  const claim = await prisma.ownershipClaimRequest.findUnique({
    where: { id },
    include: {
      vehicle: {
        select: {
          id: true,
          ownerId: true,
          plateHash: true,
          plateEncrypted: true,
          brand: true,
          model: true,
          year: true,
        },
      },
    },
  });

  if (!claim) {
    return NextResponse.json({ error: "Talep bulunamadı." }, { status: 404 });
  }

  const isAdmin = user.role === UserRole.PLATFORM_ADMIN;
  const isCurrentOwner =
    user.role === UserRole.OWNER &&
    claim.currentOwnerId === user.id &&
    claim.vehicle.ownerId === user.id;

  const canOwnerAct =
    isCurrentOwner &&
    claim.reason === OwnershipClaimReason.OWNED_BY_OTHER &&
    claim.status === OwnershipClaimStatus.PENDING;

  const canAdminAct =
    isAdmin &&
    (claim.status === OwnershipClaimStatus.PENDING ||
      claim.status === OwnershipClaimStatus.DISPUTED_BY_OWNER);

  if (!canAdminAct && !canOwnerAct) {
    return NextResponse.json(
      { error: "Bu talep üzerinde işlem yapma yetkiniz bulunmuyor." },
      { status: 403 }
    );
  }

  const { action, resolutionNote } = parsed.data;
  const now = new Date();
  const reqMeta = extractRequestMeta(request);

  if (action === "reject") {
    const nextStatus = isAdmin
      ? OwnershipClaimStatus.REJECTED
      : OwnershipClaimStatus.DISPUTED_BY_OWNER;

    const updated = await prisma.ownershipClaimRequest.update({
      where: { id: claim.id },
      data: {
        status: nextStatus,
        resolutionNote: resolutionNote || null,
        resolvedByUserId: isAdmin ? user.id : null,
        resolvedAt: isAdmin ? now : null,
      },
      select: { id: true, status: true },
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: isAdmin
        ? "OWNERSHIP_CLAIM_REJECTED_BY_ADMIN"
        : "OWNERSHIP_CLAIM_DISPUTED_BY_OWNER",
      targetType: "OwnershipClaimRequest",
      targetId: claim.id,
      metadata: {
        vehicleId: claim.vehicleId,
        reason: claim.reason,
        note: resolutionNote ?? null,
      },
    });

    return NextResponse.json({ ok: true, claim: updated });
  }

  // APPROVE
  try {
    if (claim.reason === OwnershipClaimReason.PLATE_COLLISION) {
      if (!isAdmin) {
        return NextResponse.json(
          { error: "Plaka çakışması talepleri yalnızca Süper Admin tarafından onaylanabilir." },
          { status: 403 }
        );
      }

      if (!claim.requestedVinEncrypted || !claim.requestedVinHash) {
        return NextResponse.json(
          { error: "Talep üzerinde yeni araç şase bilgisi eksik." },
          { status: 400 }
        );
      }

      const existingNewVin = await prisma.vehicle.findUnique({
        where: { vinHash: claim.requestedVinHash },
        select: { id: true },
      });
      if (existingNewVin) {
        return NextResponse.json(
          {
            error:
              "Yeni aracın şase numarası zaten sistemde mevcut; önce o aracı inceleyin.",
          },
          { status: 409 }
        );
      }

      const archivedPlatePlain = `DEVREDILDI-${claim.vehicleId.slice(-6).toUpperCase()}`;
      const archivedPlateEncrypted = encryptSensitive(archivedPlatePlain);
      const archivedPlateHash = computeHmacHash(archivedPlatePlain);

      const result = await prisma.$transaction(async (tx) => {
        // Detach plate from old vehicle without destroying its VIN maintenance history
        await tx.vehicle.update({
          where: { id: claim.vehicleId },
          data: {
            plateEncrypted: archivedPlateEncrypted,
            plateHash: archivedPlateHash,
          },
        });

        const newVehicle = await tx.vehicle.create({
          data: {
            ownerId: claim.claimantUserId,
            vinEncrypted: claim.requestedVinEncrypted!,
            vinHash: claim.requestedVinHash!,
            plateEncrypted: claim.requestedPlateEncrypted,
            plateHash: claim.requestedPlateHash,
            brand: claim.requestedBrand ?? "Diğer",
            model: claim.requestedModel ?? "Belirtilmedi",
            year: claim.requestedYear ?? now.getFullYear(),
            bodyType: claim.requestedBodyType ?? "SEDAN",
            currentKm: claim.requestedKm ?? 0,
          },
          select: { id: true },
        });

        const resolvedClaim = await tx.ownershipClaimRequest.update({
          where: { id: claim.id },
          data: {
            status: OwnershipClaimStatus.APPROVED_BY_ADMIN,
            resolutionNote: resolutionNote || "Plaka yeni araca devredildi.",
            resolvedByUserId: user.id,
            resolvedAt: now,
          },
          select: { id: true, status: true },
        });

        await tx.ownershipClaimRequest.updateMany({
          where: {
            id: { not: claim.id },
            vehicleId: claim.vehicleId,
            requestedPlateHash: claim.requestedPlateHash,
            status: {
              in: [
                OwnershipClaimStatus.PENDING,
                OwnershipClaimStatus.DISPUTED_BY_OWNER,
              ],
            },
          },
          data: {
            status: OwnershipClaimStatus.CANCELLED,
            resolutionNote: "Plaka başka bir onaylanan talep ile devredildi.",
            resolvedAt: now,
          },
        });

        return { resolvedClaim, newVehicleId: newVehicle.id };
      });

      await writeAuditLog({
        actorUserId: user.id,
        actorRole: user.role,
        action: "PLATE_COLLISION_RESOLVED",
        targetType: "OwnershipClaimRequest",
        targetId: claim.id,
        metadata: {
          oldVehicleId: claim.vehicleId,
          newVehicleId: result.newVehicleId,
          archivedPlatePlain,
        },
      });

      return NextResponse.json({
        ok: true,
        claim: result.resolvedClaim,
        newVehicleId: result.newVehicleId,
      });
    }

    // OWNED_BY_OTHER or UNCLAIMED_PLATE_MISMATCH
    const plateInUseByOther = await prisma.vehicle.findFirst({
      where: {
        plateHash: claim.requestedPlateHash,
        id: { not: claim.vehicleId },
      },
      select: { id: true },
    });

    if (plateInUseByOther) {
      return NextResponse.json(
        {
          error:
            "Talep edilen yeni plaka şu an sistemde başka bir araçta kayıtlı. Önce plaka çakışması talebini çözümleyin.",
        },
        { status: 409 }
      );
    }

    const approvedStatus = isAdmin
      ? OwnershipClaimStatus.APPROVED_BY_ADMIN
      : OwnershipClaimStatus.APPROVED_BY_OWNER;
    const previousOwnerId = claim.vehicle.ownerId;

    const updatedClaim = await prisma.$transaction(async (tx) => {
      // Atomic vehicle transfer — keeps all technical MaintenanceRecord history intact
      await tx.vehicle.update({
        where: { id: claim.vehicleId },
        data: {
          ownerId: claim.claimantUserId,
          plateEncrypted: claim.requestedPlateEncrypted,
          plateHash: claim.requestedPlateHash,
        },
      });

      // Revoke all previous owner consents so new buyer starts clean
      await tx.vehicleConsent.updateMany({
        where: {
          vehicleId: claim.vehicleId,
          status: ConsentStatus.ACTIVE,
        },
        data: {
          status: ConsentStatus.REVOKED,
          revokedAt: now,
        },
      });

      if (previousOwnerId) {
        await recordLegalConsentsBatch(tx, {
          userId: previousOwnerId,
          ipAddress: reqMeta.ipAddress,
          userAgent: reqMeta.userAgent,
          entries: [
            { consentType: LegalConsentType.POOL_SHARING, granted: false },
            { consentType: LegalConsentType.RECALL_CONTACT, granted: false },
            { consentType: LegalConsentType.MARKETING_OPT_IN, granted: false },
          ],
        });
      }

      // Close stale plate change proposals from previous ownership
      await tx.plateChangeProposal.updateMany({
        where: {
          vehicleId: claim.vehicleId,
          status: PlateChangeStatus.PENDING,
        },
        data: {
          status: PlateChangeStatus.REJECTED,
          resolvedAt: now,
        },
      });

      const resolved = await tx.ownershipClaimRequest.update({
        where: { id: claim.id },
        data: {
          status: approvedStatus,
          resolutionNote:
            resolutionNote ||
            (isAdmin
              ? "Admin doğrulaması ile sahiplik devredildi."
              : "Önceki sahip tarafından onaylanarak devredildi."),
          resolvedByUserId: user.id,
          resolvedAt: now,
        },
        select: { id: true, status: true },
      });

      // Cancel other pending claims on the same vehicle
      await tx.ownershipClaimRequest.updateMany({
        where: {
          id: { not: claim.id },
          vehicleId: claim.vehicleId,
          status: {
            in: [
              OwnershipClaimStatus.PENDING,
              OwnershipClaimStatus.DISPUTED_BY_OWNER,
            ],
          },
        },
        data: {
          status: OwnershipClaimStatus.CANCELLED,
          resolutionNote: "Araç sahipliği başka bir onaylanan talep ile devredildi.",
          resolvedAt: now,
        },
      });

      return resolved;
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "OWNERSHIP_TRANSFERRED",
      targetType: "Vehicle",
      targetId: claim.vehicleId,
      metadata: {
        claimId: claim.id,
        reason: claim.reason,
        previousOwnerId,
        newOwnerId: claim.claimantUserId,
        approvedBy: approvedStatus,
      },
    });

    return NextResponse.json({ ok: true, claim: updatedClaim });
  } catch (error) {
    console.error("resolve ownership claim error:", error);
    return NextResponse.json(
      { error: "Talep çözümlenemedi." },
      { status: 500 }
    );
  }
}
