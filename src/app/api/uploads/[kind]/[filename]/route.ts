import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const SAFE_FILENAME_RE = /^[a-f0-9-]+\.(webp|jpg|png)$/;

const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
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

  const ext = filename.split(".").pop() ?? "webp";
  const filePath = path.join(process.cwd(), "storage", "uploads", kind, filename);

  try {
    const fileBuffer = await readFile(filePath);
    return new NextResponse(fileBuffer, {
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
