import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const SAFE_FILENAME_RE = /^[a-f0-9-]+\.(webp|jpg|jpeg|png)$/;

const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ kind: string; filename: string }> }
) {
  const { kind, filename } = await context.params;

  if (
    (kind !== "odometer" && kind !== "invoice") ||
    !SAFE_FILENAME_RE.test(filename)
  ) {
    return NextResponse.json({ error: "Geçersiz dosya." }, { status: 400 });
  }

  try {
    const dbFile = await prisma.evidenceFile.findFirst({
      where: { kind, filename },
      select: { data: true, mimeType: true },
    });

    if (dbFile) {
      return new NextResponse(new Uint8Array(dbFile.data), {
        status: 200,
        headers: {
          "Content-Type": dbFile.mimeType,
          "Cache-Control": "private, max-age=86400",
        },
      });
    }
  } catch (error) {
    console.error("db evidence read error:", error);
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
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Dosya bulunamadı." }, { status: 404 });
  }
}
