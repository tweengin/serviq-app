import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { normalizeEmail } from "@/lib/password-core";
import { normalizeTrPhone } from "@/lib/phone";
import {
  EMAIL_STRICT_REGEX,
  isValidTrMobilePhone,
} from "@/lib/format-validation";
import { prisma } from "@/lib/prisma";

const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalıdır.")
    .max(80),
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta adresi giriniz.")
    .regex(
      EMAIL_STRICT_REGEX,
      "Geçerli bir e-posta adresi giriniz (örn. ad@alanadi.com)."
    ),
  phone: z.string().trim().optional().nullable(),
});

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Geçersiz profil verisi." },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const rawPhone = parsed.data.phone?.trim() || "";

    let normalizedPhone: string | null = null;
    if (rawPhone.length > 0) {
      if (!isValidTrMobilePhone(rawPhone)) {
        return NextResponse.json(
          {
            error:
              "Telefon numarası 05 ile başlayan tam 11 hane olmalıdır (örn. 0532 123 45 67).",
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

    const emailConflict = await prisma.user.findFirst({
      where: { email, id: { not: user.id } },
      select: { id: true },
    });
    if (emailConflict) {
      return NextResponse.json(
        { error: "Bu e-posta adresi başka bir hesap tarafından kullanılıyor." },
        { status: 409 }
      );
    }

    if (normalizedPhone) {
      const phoneConflict = await prisma.user.findFirst({
        where: { phone: normalizedPhone, id: { not: user.id } },
        select: { id: true },
      });
      if (phoneConflict) {
        return NextResponse.json(
          { error: "Bu telefon numarası başka bir hesapta kayıtlı." },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        fullName: parsed.data.fullName,
        email,
        phone: normalizedPhone,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
      },
    });

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: user.role,
      action: "USER_PROFILE_UPDATED",
      targetType: "User",
      targetId: user.id,
    });

    return NextResponse.json({ ok: true, user: updated });
  } catch (error) {
    console.error("profile update error:", error);
    return NextResponse.json(
      { error: "Profil güncellenemedi." },
      { status: 500 }
    );
  }
}
