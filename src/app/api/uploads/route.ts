import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const kind = String(formData.get("kind") ?? "");

    if (kind !== "odometer" && kind !== "invoice") {
      return NextResponse.json(
        { error: "Geçersiz kanıt türü." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Fotoğraf dosyası bulunamadı." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Yalnızca WebP, JPEG veya PNG görseller yüklenebilir." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Dosya boyutu 5 MB sınırını aşmamalıdır." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = `${randomUUID()}.${ext}`;
    const targetDir = path.join(process.cwd(), "storage", "uploads", kind);

    await mkdir(targetDir, { recursive: true });
    await writeFile(path.join(targetDir, filename), buffer);

    return NextResponse.json({
      ok: true,
      url: `/api/uploads/${kind}/${filename}`,
      sizeBytes: buffer.length,
    });
  } catch (error) {
    console.error("upload error:", error);
    return NextResponse.json(
      { error: "Fotoğraf sunucuya kaydedilemedi." },
      { status: 500 }
    );
  }
}
