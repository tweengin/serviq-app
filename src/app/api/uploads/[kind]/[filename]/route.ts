import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";

const SAFE_FILENAME_RE = /^[a-f0-9-]+\.(webp|jpg|jpeg|png)$/;

const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export async function GET(
  request: Request,
  context: { params: Promise<{ kind: string; filename: string }> }
) {
  // Strictly closed to unauthenticated access (401)
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const rl = checkRateLimit(request, {
    bucket: "uploads:get",
    limit: 60,
    windowMs: 60_000,
    userId: user.id,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  const { kind, filename } = await context.params;

  if (
    (kind !== "odometer" && kind !== "invoice") ||
    !SAFE_FILENAME_RE.test(filename)
  ) {
    return NextResponse.json({ error: "Geçersiz dosya." }, { status: 400 });
  }

  const expectedPath = `/api/uploads/${kind}/${filename}`;
  const now = new Date();

  const [dbFile, linkedRecord] = await Promise.all([
    prisma.evidenceFile.findFirst({
      where: { kind, filename },
      select: {
        id: true,
        data: true,
        mimeType: true,
        uploadedById: true,
        expiresAt: true,
        archivedAt: true,
      },
    }),
    prisma.maintenanceRecord.findFirst({
      where:
        kind === "invoice"
          ? { invoicePhotoUrl: expectedPath }
          : { odometerPhotoUrl: expectedPath },
      select: {
        id: true,
        serviceCenterId: true,
        evidenceExpiresAt: true,
        archivedAt: true,
        vehicle: {
          select: {
            id: true,
            ownerId: true,
          },
        },
      },
    }),
  ]);

  // Enforce retention / archival expiry
  const isExpiredOrArchived =
    Boolean(dbFile?.archivedAt) ||
    Boolean(linkedRecord?.archivedAt) ||
    Boolean(dbFile?.expiresAt && dbFile.expiresAt <= now) ||
    Boolean(
      linkedRecord?.evidenceExpiresAt && linkedRecord.evidenceExpiresAt <= now
    );

  if (isExpiredOrArchived) {
    return NextResponse.json(
      { error: "Bu görsel saklama süresi dolduğu için imha edilmiştir." },
      { status: 410 }
    );
  }

  const userServiceIds = new Set(user.serviceCenters.map((sc) => sc.id));
  const isFreshUploader = !linkedRecord && dbFile?.uploadedById === user.id;
  const isVehicleOwner =
    Boolean(linkedRecord) && linkedRecord?.vehicle.ownerId === user.id;
  const isAdmin = user.role === UserRole.PLATFORM_ADMIN;

  if (kind === "invoice") {
    // INVOICE PHOTO MATRIX: Vehicle owner only, or PLATFORM_ADMIN (with AuditLog). Services NEVER access invoices.
    if (!isVehicleOwner && !isFreshUploader && !isAdmin) {
      return NextResponse.json(
        { error: "Fatura fotoğrafına erişim yetkiniz bulunmuyor." },
        { status: 403 }
      );
    }

    if (isAdmin && !isVehicleOwner && !isFreshUploader) {
      await writeAuditLog({
        actorUserId: user.id,
        actorRole: user.role,
        action: "ADMIN_VIEWED_INVOICE_EVIDENCE",
        targetType: linkedRecord ? "MaintenanceRecord" : "EvidenceFile",
        targetId: linkedRecord?.id ?? dbFile?.id ?? filename,
        metadata: { kind, filename },
      });
    }
  } else {
    // ODOMETER PHOTO MATRIX: Owner, originating service (own record), fresh uploader, or audited PLATFORM_ADMIN.
    const isOriginatingService =
      user.role === UserRole.SERVICE_ADMIN &&
      Boolean(linkedRecord?.serviceCenterId) &&
      userServiceIds.has(linkedRecord?.serviceCenterId ?? "");

    if (!isVehicleOwner && !isOriginatingService && !isFreshUploader && !isAdmin) {
      return NextResponse.json(
        { error: "Kadran fotoğrafına erişim yetkiniz bulunmuyor." },
        { status: 403 }
      );
    }

    if (isAdmin && !isVehicleOwner && !isOriginatingService && !isFreshUploader) {
      await writeAuditLog({
        actorUserId: user.id,
        actorRole: user.role,
        action: "ADMIN_VIEWED_ODOMETER_EVIDENCE",
        targetType: linkedRecord ? "MaintenanceRecord" : "EvidenceFile",
        targetId: linkedRecord?.id ?? dbFile?.id ?? filename,
        metadata: { kind, filename },
      });
    }
  }

  if (dbFile) {
    return new NextResponse(new Uint8Array(dbFile.data), {
      status: 200,
      headers: {
        "Content-Type": dbFile.mimeType,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  // Backward compatibility for legacy local disk uploads
  const ext = filename.split(".").pop() ?? "webp";
  const filePath = path.join(process.cwd(), "storage", "uploads", kind, filename);

  try {
    const fileBuffer = await readFile(filePath);
    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Dosya bulunamadı." }, { status: 404 });
  }
}
