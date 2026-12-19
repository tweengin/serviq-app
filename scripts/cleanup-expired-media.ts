/**
 * KVKK Saklama ve İmha Yardımcı Betiği
 *
 * Kullanım:
 *   npx tsx scripts/cleanup-expired-media.ts --dry-run
 *   npx tsx scripts/cleanup-expired-media.ts
 *   npx tsx scripts/cleanup-expired-media.ts --user-id=<USER_ID> --dry-run
 *   npx tsx scripts/cleanup-expired-media.ts --user-id=<USER_ID>
 */

import { unlink } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const ARGS = process.argv.slice(2);
const DRY_RUN = ARGS.includes("--dry-run");
const USER_ID_ARG = ARGS.find((a) => a.startsWith("--user-id="));
const TARGET_USER_ID = USER_ID_ARG?.split("=")[1]?.trim() || null;

function parseUploadPath(url: string | null): { kind: string; filename: string } | null {
  if (!url) return null;
  const match = /^\/api\/uploads\/(odometer|invoice)\/([a-f0-9-]+\.(webp|jpg|jpeg|png))/.exec(
    url
  );
  if (!match) return null;
  return { kind: match[1], filename: match[2] };
}

async function tryRemoveLocalFile(kind: string, filename: string): Promise<boolean> {
  const filePath = path.join(process.cwd(), "storage", "uploads", kind, filename);
  try {
    await unlink(filePath);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const now = new Date();
  console.log(
    `[SERVIQ Media Cleanup] mode=${DRY_RUN ? "DRY_RUN" : "EXECUTE"} userId=${TARGET_USER_ID ?? "ALL_EXPIRED"}`
  );

  const recordWhere = TARGET_USER_ID
    ? {
        vehicle: { ownerId: TARGET_USER_ID },
        archivedAt: null,
      }
    : {
        evidenceExpiresAt: { lte: now },
        archivedAt: null,
      };

  const targetRecords = await prisma.maintenanceRecord.findMany({
    where: recordWhere,
    select: {
      id: true,
      odometerPhotoUrl: true,
      invoicePhotoUrl: true,
      evidenceExpiresAt: true,
    },
  });

  const orphanEvidenceWhere = TARGET_USER_ID
    ? {
        uploadedById: TARGET_USER_ID,
        archivedAt: null,
      }
    : {
        expiresAt: { lte: now },
        archivedAt: null,
      };

  const expiredEvidenceFiles = await prisma.evidenceFile.findMany({
    where: orphanEvidenceWhere,
    select: { id: true, kind: true, filename: true },
  });

  console.log(
    `Found ${targetRecords.length} MaintenanceRecord(s) and ${expiredEvidenceFiles.length} EvidenceFile(s) eligible for cleanup.`
  );

  if (DRY_RUN) {
    console.log("Dry-run completed. No records or files were modified.");
    return;
  }

  let deletedDbFiles = 0;
  let deletedDiskFiles = 0;

  for (const rec of targetRecords) {
    const refs = [
      parseUploadPath(rec.odometerPhotoUrl),
      parseUploadPath(rec.invoicePhotoUrl),
    ].filter((r): r is { kind: string; filename: string } => r !== null);

    for (const ref of refs) {
      const removed = await prisma.evidenceFile.deleteMany({
        where: { kind: ref.kind, filename: ref.filename },
      });
      deletedDbFiles += removed.count;
      if (await tryRemoveLocalFile(ref.kind, ref.filename)) {
        deletedDiskFiles++;
      }
    }

    await prisma.maintenanceRecord.update({
      where: { id: rec.id },
      data: {
        odometerPhotoUrl: "[IMHA_EDILDI]",
        invoicePhotoUrl: null,
        archivedAt: now,
      },
    });
  }

  for (const ef of expiredEvidenceFiles) {
    const removed = await prisma.evidenceFile.deleteMany({
      where: { id: ef.id },
    });
    deletedDbFiles += removed.count;
    if (await tryRemoveLocalFile(ef.kind, ef.filename)) {
      deletedDiskFiles++;
    }
  }

  await prisma.auditLog.create({
    data: {
      actorRole: "SYSTEM_SCRIPT",
      action: "MEDIA_RETENTION_CLEANUP",
      targetType: TARGET_USER_ID ? "User" : "EvidenceRetention",
      targetId: TARGET_USER_ID ?? now.toISOString().slice(0, 10),
      metadataJson: {
        anonymizedRecords: targetRecords.length,
        deletedDbFiles,
        deletedDiskFiles,
        executedAt: now.toISOString(),
      },
    },
  });

  console.log(
    `Cleanup finished: anonymizedRecords=${targetRecords.length}, deletedDbFiles=${deletedDbFiles}, deletedDiskFiles=${deletedDiskFiles}.`
  );
}

main()
  .catch((err) => {
    console.error("Cleanup script failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
