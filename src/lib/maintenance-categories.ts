/**
 * Multi-category maintenance group helpers.
 * Safe for both client and server usage (do NOT import `server-only`).
 */

export interface MaintenanceCategoryGroup {
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  items: string[];
  faultNote?: string | null;
}

export function parseCategoryGroups(raw: unknown): MaintenanceCategoryGroup[] {
  if (!Array.isArray(raw)) return [];
  const parsed: MaintenanceCategoryGroup[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const categoryId =
      typeof obj.categoryId === "string" ? obj.categoryId.trim() : "";
    const categorySlug =
      typeof obj.categorySlug === "string" ? obj.categorySlug.trim() : "";
    const categoryName =
      typeof obj.categoryName === "string" ? obj.categoryName.trim() : "";
    if (!categoryName) continue;

    const items = Array.isArray(obj.items)
      ? obj.items
          .filter((item): item is string => typeof item === "string")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const faultNote =
      typeof obj.faultNote === "string" && obj.faultNote.trim().length > 0
        ? obj.faultNote.trim()
        : null;

    parsed.push({
      categoryId: categoryId || categorySlug || categoryName,
      categorySlug: categorySlug || categoryId || "genel",
      categoryName,
      items,
      faultNote,
    });
  }

  return parsed;
}

export function buildMultiCategoryTitle(
  groups: MaintenanceCategoryGroup[]
): string {
  if (groups.length === 0) return "";
  if (groups.length === 1) {
    const g = groups[0];
    return g.items.length > 0
      ? `${g.categoryName} — ${g.items.join(", ")}`
      : g.categoryName;
  }

  return groups
    .map((g) =>
      g.items.length > 0 ? `${g.categoryName} (${g.items.length})` : g.categoryName
    )
    .join(" + ");
}

export function formatCategoryGroupsForWhatsApp(
  groups: MaintenanceCategoryGroup[]
): string[] {
  return groups.map((g) => {
    const itemText =
      g.items.length > 0 ? g.items.join(", ") : "Genel işlem";
    const noteText = g.faultNote ? ` (${g.faultNote})` : "";
    return `• ${g.categoryName}: ${itemText}${noteText}`;
  });
}
