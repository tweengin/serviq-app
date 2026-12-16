import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { canonicalizeTrLocation } from "@/data/tr-locations";
import { isValidTrMobilePhone } from "@/lib/format-validation";
import { normalizeTrPhone } from "@/lib/phone";
import { prisma } from "@/lib/prisma";

const updateServiceProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Servis adı en az 2 karakter olmalıdır.")
    .max(100),
  city: z.string().trim().min(2, "İl seçimi zorunludur."),
  district: z.string().trim().min(2, "İlçe seçimi zorunludur."),
  phone: z.string().trim().optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
});

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (
    user.role !== UserRole.SERVICE_ADMIN &&
    user.role !== UserRole.PLATFORM_ADMIN
  ) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 403 });
  }

  const serviceCenter =
    user.serviceCenters[0] ??
    (user.role === UserRole.PLATFORM_ADMIN
      ? await prisma.serviceCenter.findFirst({ orderBy: { createdAt: "asc" } })
      : null);

  if (!serviceCenter) {
    return NextResponse.json(
      { error: "Servis işletmesi bulunamadı." },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const parsed = updateServiceProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz servis verisi." },
        { status: 400 }
      );
    }

    const canonicalLoc = canonicalizeTrLocation(
      parsed.data.city,
      parsed.data.district
    );
    if (!canonicalLoc) {
      return NextResponse.json(
        {
          error:
            "Lütfen listeden geçerli bir Türkiye ili ve o ile bağlı bir ilçe seçiniz.",
        },
        { status: 400 }
      );
    }

    const rawPhone = parsed.data.phone?.trim() || "";
    let normalizedPhone: string | null = null;
    if (rawPhone.length > 0) {
      if (!isValidTrMobilePhone(rawPhone)) {
        return NextResponse.json(
          {
            error:
              "Servis telefonu 05 ile başlayan tam 11 hane olmalıdır (örn. 0532 123 45 67).",
          },
          { status: 400 }
        );
      }
      normalizedPhone = normalizeTrPhone(rawPhone);
      if (!normalizedPhone) {
        return NextResponse.json(
          { error: "Geçersiz telefon numarası." },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.serviceCenter.update({
      where: { id: serviceCenter.id },
      data: {
        name: parsed.data.name,
        city: canonicalLoc.city,
        district: canonicalLoc.district,
        phone: normalizedPhone,
        address: parsed.data.address?.trim() || null,
      },
      select: {
        id: true,
        name: true,
        city: true,
        district: true,
        phone: true,
        address: true,
      },
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "SERVICE_PROFILE_UPDATED",
      targetType: "ServiceCenter",
      targetId: serviceCenter.id,
      metadata: {
        city: canonicalLoc.city,
        district: canonicalLoc.district,
      },
    });

    return NextResponse.json({ ok: true, serviceCenter: updated });
  } catch (error) {
    console.error("service profile update error:", error);
    return NextResponse.json(
      { error: "Servis profili güncellenemedi." },
      { status: 500 }
    );
  }
}
