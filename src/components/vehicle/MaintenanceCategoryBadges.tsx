import type { MaintenanceCategoryGroup } from "@/lib/maintenance-categories";

function resolveCategoryStyle(slugOrName: string): {
  boxClass: string;
  badgeClass: string;
} {
  const key = slugOrName.toLocaleLowerCase("tr-TR");
  if (key.includes("ariza") || key.includes("arıza")) {
    return {
      boxClass: "border-amber-warn/40 bg-amber-warn/10",
      badgeClass: "bg-amber-warn text-white",
    };
  }
  if (key.includes("agir") || key.includes("ağır")) {
    return {
      boxClass: "border-navy/20 bg-navy/5",
      badgeClass: "bg-navy text-white",
    };
  }
  if (key.includes("degis") || key.includes("değiş")) {
    return {
      boxClass: "border-electric/25 bg-electric/5",
      badgeClass: "bg-electric text-white",
    };
  }
  return {
    boxClass: "border-digital-green/35 bg-digital-green/10",
    badgeClass: "bg-digital-green text-white",
  };
}

export function MaintenanceCategoryBadges({
  groups,
  compact = false,
}: {
  groups: MaintenanceCategoryGroup[];
  compact?: boolean;
}) {
  if (!groups || groups.length === 0) return null;

  return (
    <div className={compact ? "mt-2 space-y-1.5" : "mt-2.5 space-y-2"}>
      {groups.map((group) => {
        const style = resolveCategoryStyle(
          `${group.categorySlug} ${group.categoryName}`
        );
        return (
          <div
            key={group.categoryId}
            className={`rounded-xl border ${style.boxClass} ${
              compact ? "px-2.5 py-1.5" : "px-3 py-2"
            }`}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${style.badgeClass}`}
              >
                {group.categoryName}
              </span>
              {group.items.length > 0 ? (
                group.items.map((item) => (
                  <span
                    key={item}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-navy"
                  >
                    {item}
                  </span>
                ))
              ) : (
                <span className="text-[11px] font-semibold text-slate-muted">
                  Genel işlem
                </span>
              )}
            </div>

            {!compact && group.faultNote && (
              <p className="mt-1.5 text-[11px] font-semibold text-navy">
                <strong>Tespit / Çözüm:</strong> {group.faultNote}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
