import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import {
  detectImageMagicBytes,
  MAX_EVIDENCE_FILE_BYTES,
} from "@/lib/image-magic";
import { verifyOdometerPhoto } from "@/lib/odometer-vision";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, createRateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const rl = checkRateLimit(request, {
    bucket: "uploads:post",
    limit: 20,
    windowMs: 60_000,
    userId: user.id,
  });
  if (!rl.allowed) {
    return createRateLimitResponse(rl);
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const kind = String(formData.get("kind") ?? "");

    if (kind !== "odometer" && kind !== "invoice" && kind !== "ownership") {
      return NextResponse.json(
        { error: "Geçersiz kanıt türü." },
        { status: 400 }
      );
    }

    if (
      kind === "ownership" &&
      user.role !== UserRole.OWNER &&
      user.role !== UserRole.PLATFORM_ADMIN
    ) {
      return NextResponse.json(
        { error: "Sahiplik doğrulama belgesi yalnızca araç sahipleri tarafından yüklenebilir." },
        { status: 403 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Fotoğraf dosyası bulunamadı." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_EVIDENCE_FILE_BYTES) {
      return NextResponse.json(
        { error: "Dosya boyutu 5 MB sınırını aşmamalıdır." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length <= 0 || buffer.length > MAX_EVIDENCE_FILE_BYTES) {
      return NextResponse.json(
        { error: "Dosya boyutu 5 MB sınırını aşmamalıdır." },
        { status: 400 }
      );
    }

    // Strict server-side magic-byte signature validation (never trust client Content-Type)
    const detected = detectImageMagicBytes(buffer);
    if (!detected) {
      return NextResponse.json(
        {
          error:
            "Dosya içeriği geçerli bir JPEG, PNG veya WebP görüntüsü değil.",
        },
        { status: 400 }
      );
    }

    let verification = null;
    if (kind === "odometer") {
      const rawExpectedKm = formData.get("expectedKm");
      const parsedExpected =
        typeof rawExpectedKm === "string" && rawExpectedKm.trim() !== ""
          ? Number(rawExpectedKm)
          : undefined;
      const expectedKm =
        parsedExpected !== undefined &&
        Number.isFinite(parsedExpected) &&
        parsedExpected > 0
          ? Math.round(parsedExpected)
          : undefined;

      verification = await verifyOdometerPhoto(
        buffer,
        detected.canonicalMime,
        expectedKm
      );

      if (verification.rejected) {
        return NextResponse.json(
          {
            code: "INVALID_ODOMETER_PHOTO",
            error:
              verification.reasonTr ||
              "Bu görsel gerçek bir araç KM kadranı gibi görünmüyor (alakasız görsel veya kağıt/ekran görüntüsü). Lütfen doğrudan aracın gösterge panelini çekin.",
            verification,
          },
          { status: 422 }
        );
      }
    }

    const filename = `${randomUUID()}.${detected.ext}`;

    await prisma.evidenceFile.create({
      data: {
        kind,
        filename,
        mimeType: detected.canonicalMime,
        sizeBytes: buffer.length,
        data: buffer,
        uploadedById: user.id,
      },
    });

    return NextResponse.json({
      ok: true,
      url: `/api/uploads/${kind}/${filename}`,
      sizeBytes: buffer.length,
      mimeType: detected.canonicalMime,
      ...(verification ? { verification } : {}),
    });
  } catch (error) {
    console.error("upload error:", error);
    return NextResponse.json(
      { error: "Fotoğraf sunucuya kaydedilemedi." },
      { status: 500 }
    );
  }
}
