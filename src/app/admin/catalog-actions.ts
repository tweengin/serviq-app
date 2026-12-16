"use server";

import { revalidatePath } from "next/cache";
import { UserRole } from "@prisma/client";
import { writeAuditLog } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface ActionResult {
  ok: boolean;
  outcome?: "saved" | "deleted" | "archived";
  message: string;
}

function slugifyTr(raw: string): string {
  const trMap: Record<string, string> = {
    ç: "c",
    ğ: "g",
    ı: "i",
    ö: "o",
    ş: "s",
    ü: "u",
    Ç: "c",
    Ğ: "g",
    İ: "i",
    I: "i",
    Ö: "o",
    Ş: "s",
    Ü: "u",
  };
  const replaced = raw
    .split("")
    .map((ch) => trMap[ch] ?? ch)
    .join("");
  return replaced
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

async function resolveUniqueCategorySlug(baseSlug: string): Promise<string> {
  const root = baseSlug || `kategori-${Date.now().toString(36)}`;
  let candidate = root;
  let counter = 2;
  while (
    await prisma.maintenanceCategory.findUnique({
      where: { slug: candidate },
      select: { id: true },
    })
  ) {
    candidate = `${root}-${counter}`;
    counter++;
  }
  return candidate;
}

function revalidateCatalogRoutes() {
  revalidatePath("/admin");
  revalidatePath("/servis");
  revalidatePath("/araclarim");
  revalidatePath("/servisler");
}

export async function createCategoryAction(input: {
  name: string;
  parentId?: string | null;
  defaultIntervalKm?: number | null;
  sortOrder?: number;
  allowFreeText?: boolean;
}): Promise<ActionResult> {
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const name = input.name.trim();
  if (name.length < 2) {
    return { ok: false, message: "Kategori adı en az 2 karakter olmalıdır." };
  }

  const parentId = input.parentId?.trim() || null;
  if (parentId) {
    const parentExists = await prisma.maintenanceCategory.findUnique({
      where: { id: parentId },
      select: { id: true },
    });
    if (!parentExists) {
      return { ok: false, message: "Bağlı ana kategori bulunamadı." };
    }
  }

  const slug = await resolveUniqueCategorySlug(slugifyTr(name));
  const kmVal =
    input.defaultIntervalKm && input.defaultIntervalKm > 0
      ? Math.round(input.defaultIntervalKm)
      : null;
  const sortOrder =
    typeof input.sortOrder === "number" && Number.isFinite(input.sortOrder)
      ? Math.round(input.sortOrder)
      : 50;

  const created = await prisma.maintenanceCategory.create({
    data: {
      name,
      slug,
      parentId,
      defaultIntervalKm: kmVal,
      sortOrder,
      allowFreeText: Boolean(input.allowFreeText),
      isActive: true,
    },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: parentId ? "ADMIN_SUBCATEGORY_CREATED" : "ADMIN_CATEGORY_CREATED",
    targetType: "MaintenanceCategory",
    targetId: created.id,
    metadata: { name, slug, parentId, allowFreeText: created.allowFreeText },
  });

  revalidateCatalogRoutes();
  return {
    ok: true,
    outcome: "saved",
    message: parentId
      ? `"${name}" alt seçeneği eklendi.`
      : `"${name}" ana kategorisi eklendi.`,
  };
}

export async function updateCategoryAction(input: {
  id: string;
  name: string;
  defaultIntervalKm?: number | null;
  sortOrder?: number;
  allowFreeText?: boolean;
}): Promise<ActionResult> {
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const name = input.name.trim();
  if (!input.id || name.length < 2) {
    return { ok: false, message: "Geçerli bir kategori adı girin." };
  }

  const kmVal =
    input.defaultIntervalKm && input.defaultIntervalKm > 0
      ? Math.round(input.defaultIntervalKm)
      : null;
  const sortOrder =
    typeof input.sortOrder === "number" && Number.isFinite(input.sortOrder)
      ? Math.round(input.sortOrder)
      : 0;

  const updated = await prisma.maintenanceCategory.update({
    where: { id: input.id },
    data: {
      name,
      defaultIntervalKm: kmVal,
      sortOrder,
      allowFreeText: Boolean(input.allowFreeText),
    },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_CATEGORY_UPDATED",
    targetType: "MaintenanceCategory",
    targetId: updated.id,
    metadata: { name, defaultIntervalKm: kmVal, sortOrder },
  });

  revalidateCatalogRoutes();
  return {
    ok: true,
    outcome: "saved",
    message: `"${name}" güncellendi.`,
  };
}

export async function toggleCategoryActiveAction(
  id: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  if (!id) return { ok: false, message: "Kategori ID eksik." };

  const updated = await prisma.maintenanceCategory.update({
    where: { id },
    data: { isActive: nextActive },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_CATEGORY_TOGGLED",
    targetType: "MaintenanceCategory",
    targetId: id,
    metadata: { isActive: nextActive },
  });

  revalidateCatalogRoutes();
  return {
    ok: true,
    outcome: "saved",
    message: `"${updated.name}" ${nextActive ? "aktif edildi" : "pasife alındı"}.`,
  };
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  if (!id) return { ok: false, message: "Kategori ID eksik." };

  const target = await prisma.maintenanceCategory.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      children: { select: { id: true } },
    },
  });

  if (!target) {
    return { ok: false, message: "Kategori bulunamadı." };
  }

  const allIds = [target.id, ...target.children.map((c) => c.id)];
  const usedCount = await prisma.maintenanceRecord.count({
    where: { categoryId: { in: allIds } },
  });

  if (usedCount > 0) {
    await prisma.maintenanceCategory.updateMany({
      where: { id: { in: allIds } },
      data: { isActive: false },
    });

    await writeAuditLog({
      actorUserId: admin.id,
      actorRole: admin.role,
      action: "ADMIN_CATEGORY_ARCHIVED",
      targetType: "MaintenanceCategory",
      targetId: target.id,
      metadata: { name: target.name, usedCount },
    });

    revalidateCatalogRoutes();
    return {
      ok: true,
      outcome: "archived",
      message: `"${target.name}" geçmiş ${usedCount} bakım kaydında kullanıldığı için silinmedi; otomatik olarak pasife (arşive) alındı.`,
    };
  }

  await prisma.maintenanceCategory.delete({
    where: { id: target.id },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_CATEGORY_DELETED",
    targetType: "MaintenanceCategory",
    targetId: target.id,
    metadata: { name: target.name },
  });

  revalidateCatalogRoutes();
  return {
    ok: true,
    outcome: "deleted",
    message: `"${target.name}" kalıcı olarak silindi.`,
  };
}

export async function createInsuranceAction(input: {
  name: string;
  code: string;
  offersKasko?: boolean;
  offersTrafik?: boolean;
}): Promise<ActionResult> {
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const name = input.name.trim();
  const code = input.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, "_");

  if (name.length < 2 || code.length < 2) {
    return {
      ok: false,
      message: "Firma adı ve kısa kod en az 2 karakter olmalıdır.",
    };
  }

  const created = await prisma.insuranceCompany.upsert({
    where: { code },
    update: {
      name,
      offersKasko: input.offersKasko ?? true,
      offersTrafik: input.offersTrafik ?? true,
      isActive: true,
    },
    create: {
      name,
      code,
      offersKasko: input.offersKasko ?? true,
      offersTrafik: input.offersTrafik ?? true,
      isActive: true,
    },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_INSURANCE_UPSERTED",
    targetType: "InsuranceCompany",
    targetId: created.id,
    metadata: { name, code },
  });

  revalidateCatalogRoutes();
  return {
    ok: true,
    outcome: "saved",
    message: `"${name}" sigorta firması kaydedildi.`,
  };
}

export async function updateInsuranceAction(input: {
  id: string;
  name: string;
  code: string;
  offersKasko: boolean;
  offersTrafik: boolean;
}): Promise<ActionResult> {
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  const name = input.name.trim();
  const code = input.code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, "_");

  if (!input.id || name.length < 2 || code.length < 2) {
    return { ok: false, message: "Geçerli firma adı ve kodu girin." };
  }

  const updated = await prisma.insuranceCompany.update({
    where: { id: input.id },
    data: {
      name,
      code,
      offersKasko: input.offersKasko,
      offersTrafik: input.offersTrafik,
    },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_INSURANCE_UPDATED",
    targetType: "InsuranceCompany",
    targetId: updated.id,
    metadata: { name, code },
  });

  revalidateCatalogRoutes();
  return {
    ok: true,
    outcome: "saved",
    message: `"${name}" güncellendi.`,
  };
}

export async function toggleInsuranceActiveAction(
  id: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  if (!id) return { ok: false, message: "Sigorta firması ID eksik." };

  const updated = await prisma.insuranceCompany.update({
    where: { id },
    data: { isActive: nextActive },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_INSURANCE_TOGGLED",
    targetType: "InsuranceCompany",
    targetId: id,
    metadata: { isActive: nextActive },
  });

  revalidateCatalogRoutes();
  return {
    ok: true,
    outcome: "saved",
    message: `"${updated.name}" ${nextActive ? "aktif edildi" : "pasife alındı"}.`,
  };
}

export async function deleteInsuranceAction(id: string): Promise<ActionResult> {
  const admin = await requireUser([UserRole.PLATFORM_ADMIN]);
  if (!id) return { ok: false, message: "Sigorta firması ID eksik." };

  const company = await prisma.insuranceCompany.findUnique({
    where: { id },
    select: { id: true, name: true },
  });
  if (!company) {
    return { ok: false, message: "Sigorta firması bulunamadı." };
  }

  const partnerCount = await prisma.serviceInsurancePartner.count({
    where: { insuranceCompanyId: id },
  });

  if (partnerCount > 0) {
    await prisma.insuranceCompany.update({
      where: { id },
      data: { isActive: false },
    });

    await writeAuditLog({
      actorUserId: admin.id,
      actorRole: admin.role,
      action: "ADMIN_INSURANCE_ARCHIVED",
      targetType: "InsuranceCompany",
      targetId: id,
      metadata: { name: company.name, partnerCount },
    });

    revalidateCatalogRoutes();
    return {
      ok: true,
      outcome: "archived",
      message: `"${company.name}" ${partnerCount} servis anlaşmasında kullanıldığı için silinmedi; pasife alındı.`,
    };
  }

  await prisma.insuranceCompany.delete({
    where: { id },
  });

  await writeAuditLog({
    actorUserId: admin.id,
    actorRole: admin.role,
    action: "ADMIN_INSURANCE_DELETED",
    targetType: "InsuranceCompany",
    targetId: id,
    metadata: { name: company.name },
  });

  revalidateCatalogRoutes();
  return {
    ok: true,
    outcome: "deleted",
    message: `"${company.name}" kalıcı olarak silindi.`,
  };
}
