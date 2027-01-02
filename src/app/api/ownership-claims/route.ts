import { NextResponse } from "next/server";
import {
  OwnershipClaimReason,
  OwnershipClaimStatus,
  UserRole,
  VehicleBodyType,
} from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { decryptSensitive, prepareVehicleIdentifiers } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";
import { inferBodyType } from "@/lib/vehicle-catalog";
import { TR_PLATE_REGEX, VIN_ISO_REGEX } from "@/lib/vehicle-validation";

const OWNERSHIP_UPLOAD_RE = /^\/api\/uploads\/ownership\/([a-f0-9-]+\.(webp|jpg|jpeg|png))$/;

const createClaimSchema = z.object({
  vin: z
    .string()
    .transform((v) => v.trim().toUpperCase().replace(/[\s-]+/g, ""))
    .refine(
      (v) => VIN_ISO_REGEX.test(v),
      "Şase numarası geçerli 17 karakter olmalıdır."
    ),
  plate: z
    .string()
    .transform((p) => p.trim().toUpperCase().replace(/[\s-]+/g, ""))
    .refine(
      (p) => TR_PLATE_REGEX.test(p),
      "Geçerli bir Türkiye plakası giriniz."
    ),
  proofPhotoUrl: z
    .string()
    .trim()
    .regex(
      OWNERSHIP_UPLOAD_RE,
      "Lütfen geçerli bir ruhsat / noter satış belgesi fotoğrafı yükleyin."
    ),
  note: z.string().trim().max(400).optional(),
  brand: z.string().trim().min(2).max(40).optional(),
  model: z.string().trim().min(1).max(50).optional(),
  year: z.coerce.number().int().min(1980).max(2028).optional(),
  bodyType: z.enum(["HATCHBACK", "SEDAN", "SUV", "COMMERCIAL"]).optional(),
  currentKm: z.coerce.number().int().min(0).max(2000000).optional(),
});

function maskPersonName(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? `${part}*` : `${part[0]}***`))
    .join(" ");
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  if (user.role === UserRole.PLATFORM_ADMIN) {
    const [activeClaims, resolvedClaims] = await Promise.all([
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
              id: true,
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
      prisma.ownershipClaimRequest.findMany({
        where: {
          status: {
            notIn: [
              OwnershipClaimStatus.PENDING,
              OwnershipClaimStatus.DISPUTED_BY_OWNER,
            ],
          },
        },
        include: {
          vehicle: {
            select: {
              id: true,
              brand: true,
              model: true,
              year: true,
              plateEncrypted: true,
            },
          },
          claimantUser: { select: { fullName: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({
      activeClaims: activeClaims.map((c) => ({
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
      })),
      resolvedClaims: resolvedClaims.map((c) => ({
        id: c.id,
        reason: c.reason,
        status: c.status,
        vehicleLabel: `${c.vehicle.year} ${c.vehicle.brand} ${c.vehicle.model}`,
        requestedPlate: decryptSensitive(c.requestedPlateEncrypted),
        claimantName: c.claimantUser.fullName,
        resolutionNote: c.resolutionNote,
        resolvedAt: c.resolvedAt?.toISOString() ?? null,
      })),
    });
  }

  if (user.role !== UserRole.OWNER) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const [incoming, outgoing] = await Promise.all([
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
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
            plateEncrypted: true,
          },
        },
        claimantUser: { select: { fullName: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.ownershipClaimRequest.findMany({
      where: { claimantUserId: user.id },
      include: {
        vehicle: {
          select: {
            id: true,
            brand: true,
            model: true,
            year: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return NextResponse.json({
    incoming: incoming.map((c) => ({
      id: c.id,
      reason: c.reason,
      status: c.status,
      vehicleLabel: `${c.vehicle.year} ${c.vehicle.brand} ${c.vehicle.model}`,
      currentPlate: decryptSensitive(c.vehicle.plateEncrypted),
      requestedPlate: decryptSensitive(c.requestedPlateEncrypted),
      claimantMaskedName: maskPersonName(c.claimantUser.fullName),
      proofPhotoUrl: c.proofPhotoUrl,
      note: c.note,
      createdAt: c.createdAt.toISOString(),
    })),
    outgoing: outgoing.map((c) => ({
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
      resolvedAt: c.resolvedAt?.toISOString() ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== UserRole.OWNER && user.role !== UserRole.PLATFORM_ADMIN) {
    return NextResponse.json(
      { error: "Sahiplik talebi yalnızca araç sahipleri tarafından oluşturulabilir." },
      { status: 403 }
    );
  }
  if (
    user.role !== UserRole.PLATFORM_ADMIN &&
    user.email &&
    !user.emailVerifiedAt
  ) {
    return NextResponse.json(
      {
        code: "EMAIL_VERIFICATION_REQUIRED",
        error:
          "Sahiplik talebi oluşturmak için önce e-posta adresinizi doğrulamanız gerekiyor.",
      },
      { status: 403 }
    );
  }

  const rl = checkRateLimit(request, {
    bucket: "ownership-claims:post",
    limit: 10,
    windowMs: 15 * 60_000,
    userId: user.id,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  try {
    const body = await request.json();
    const parsed = createClaimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Talep bilgileri geçersiz." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const match = OWNERSHIP_UPLOAD_RE.exec(data.proofPhotoUrl);
    const filename = match?.[1];
    if (!filename) {
      return NextResponse.json(
        { error: "Geçersiz belge bağlantısı." },
        { status: 400 }
      );
    }

    // Verify uploaded proof file actually exists and belongs to the requesting user
    const evidence = await prisma.evidenceFile.findFirst({
      where: { kind: "ownership", filename },
      select: { id: true, uploadedById: true, archivedAt: true },
    });

    if (!evidence || evidence.archivedAt) {
      return NextResponse.json(
        { error: "Yüklenen belge bulunamadı. Lütfen yeniden yükleyin." },
        { status: 400 }
      );
    }

    if (evidence.uploadedById !== user.id) {
      return NextResponse.json(
        { error: "Başka bir kullanıcıya ait belgeyi kullanamazsınız." },
        { status: 403 }
      );
    }

    const identifiers = prepareVehicleIdentifiers(data.vin, data.plate);
    const byVin = await prisma.vehicle.findUnique({
      where: { vinHash: identifiers.vinHash },
      select: { id: true, ownerId: true, plateHash: true },
    });

    let targetVehicleId: string;
    let currentOwnerId: string | null = null;
    let reason: OwnershipClaimReason;
    let isPlateCollision = false;

    if (byVin) {
      if (byVin.ownerId === user.id) {
        return NextResponse.json(
          { error: "Bu araç zaten hesabınızda kayıtlı." },
          { status: 400 }
        );
      }

      if (byVin.ownerId === null) {
        if (byVin.plateHash === identifiers.plateHash) {
          return NextResponse.json(
            {
              error:
                "Şase ve plaka birebir eşleşiyor; aracı talep açmadan doğrudan hesabınıza ekleyebilirsiniz.",
            },
            { status: 400 }
          );
        }
        targetVehicleId = byVin.id;
        reason = OwnershipClaimReason.UNCLAIMED_PLATE_MISMATCH;
      } else {
        targetVehicleId = byVin.id;
        currentOwnerId = byVin.ownerId;
        reason = OwnershipClaimReason.OWNED_BY_OTHER;
      }
    } else {
      const byPlate = await prisma.vehicle.findFirst({
        where: { plateHash: identifiers.plateHash },
        select: { id: true, ownerId: true },
      });

      if (!byPlate) {
        return NextResponse.json(
          {
            error:
              "Sistemde çakışan bir kayıt bulunamadı; aracı doğrudan ekleyebilirsiniz.",
          },
          { status: 404 }
        );
      }

      if (byPlate.ownerId === user.id) {
        return NextResponse.json(
          {
            error:
              "Bu plaka zaten hesabınızdaki başka bir araçta kayıtlı görünüyor.",
          },
          { status: 400 }
        );
      }

      targetVehicleId = byPlate.id;
      currentOwnerId = byPlate.ownerId;
      reason = OwnershipClaimReason.PLATE_COLLISION;
      isPlateCollision = true;
    }

    const existingPending = await prisma.ownershipClaimRequest.findFirst({
      where: {
        vehicleId: targetVehicleId,
        claimantUserId: user.id,
        status: {
          in: [
            OwnershipClaimStatus.PENDING,
            OwnershipClaimStatus.DISPUTED_BY_OWNER,
          ],
        },
      },
      select: { id: true, status: true },
    });

    if (existingPending) {
      return NextResponse.json(
        {
          code: "DUPLICATE_PENDING_CLAIM",
          error:
            "Bu araç için zaten incelemede olan bir sahiplik talebiniz bulunuyor.",
        },
        { status: 409 }
      );
    }

    const resolvedBodyType = isPlateCollision
      ? ((data.bodyType ??
          inferBodyType(
            data.brand ?? "",
            data.model ?? "",
            "SEDAN"
          )) as VehicleBodyType)
      : null;

    const claim = await prisma.ownershipClaimRequest.create({
      data: {
        vehicleId: targetVehicleId,
        claimantUserId: user.id,
        currentOwnerId,
        reason,
        status: OwnershipClaimStatus.PENDING,
        requestedPlateEncrypted: identifiers.plateEncrypted,
        requestedPlateHash: identifiers.plateHash,
        requestedVinEncrypted: isPlateCollision
          ? identifiers.vinEncrypted
          : null,
        requestedVinHash: isPlateCollision ? identifiers.vinHash : null,
        requestedBrand: isPlateCollision ? (data.brand ?? null) : null,
        requestedModel: isPlateCollision ? (data.model ?? null) : null,
        requestedYear: isPlateCollision ? (data.year ?? null) : null,
        requestedBodyType: resolvedBodyType,
        requestedKm: isPlateCollision ? (data.currentKm ?? 0) : null,
        proofPhotoUrl: data.proofPhotoUrl,
        note: data.note || null,
      },
      select: {
        id: true,
        reason: true,
        status: true,
        createdAt: true,
      },
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "OWNERSHIP_CLAIM_CREATED",
      targetType: "OwnershipClaimRequest",
      targetId: claim.id,
      metadata: { vehicleId: targetVehicleId, reason },
    });

    return NextResponse.json({ ok: true, claim }, { status: 201 });
  } catch (error) {
    console.error("create ownership claim error:", error);
    return NextResponse.json(
      { error: "Sahiplik talebi oluşturulamadı." },
      { status: 500 }
    );
  }
}
