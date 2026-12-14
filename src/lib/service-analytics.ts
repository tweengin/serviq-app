import "server-only";
import { type ServiceCenter } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isServiceProActive } from "@/lib/work-order-access";

export type AnalyticsRange = "daily" | "weekly" | "monthly";

export interface AnonymizedServiceReport {
  isProActive: boolean;
  requestedRange: AnalyticsRange;
  effectiveRange: AnalyticsRange;
  lockedRanges: AnalyticsRange[];
  totalOperations: number;
  kmWarningCount: number;
  topBrands: Array<{ label: string; count: number }>;
  topOperations: Array<{ label: string; count: number }>;
  recentEntries: Array<{
    id: string;
    vehicleBrand: string;
    vehicleModel: string;
    operationTitle: string;
    partsSummary: string | null;
    kmWarning: boolean;
    performedAt: string;
  }>;
  monthlySummary: {
    periodMonth: string;
    totalWorkOrders: number;
    verifiedRecordsCount: number;
    completedRecallsCount: number;
    avgVehicleKm: number | null;
  } | null;
}

export async function getAnonymizedServiceReport(
  serviceCenter: ServiceCenter,
  requestedRange: AnalyticsRange = "monthly"
): Promise<AnonymizedServiceReport> {
  const isPro = isServiceProActive(serviceCenter);
  const effectiveRange: AnalyticsRange = isPro ? requestedRange : "monthly";
  const lockedRanges: AnalyticsRange[] = isPro ? [] : ["daily", "weekly"];

  const daysBack =
    effectiveRange === "daily" ? 1 : effectiveRange === "weekly" ? 7 : 30;
  const cutoff = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);

  const [logs, latestMonthly] = await Promise.all([
    prisma.serviceAnalyticsLog.findMany({
      where: {
        serviceCenterId: serviceCenter.id,
        performedAt: { gte: cutoff },
      },
      orderBy: { performedAt: "desc" },
      take: 100,
    }),
    prisma.serviceAnalytics.findFirst({
      where: { serviceCenterId: serviceCenter.id },
      orderBy: { periodMonth: "desc" },
    }),
  ]);

  const brandMap = new Map<string, number>();
  const opMap = new Map<string, number>();
  let kmWarningCount = 0;

  for (const log of logs) {
    const brandKey = `${log.vehicleBrand} ${log.vehicleModel}`.trim();
    brandMap.set(brandKey, (brandMap.get(brandKey) ?? 0) + 1);
    opMap.set(log.operationTitle, (opMap.get(log.operationTitle) ?? 0) + 1);
    if (log.kmWarning) kmWarningCount += 1;
  }

  const topBrands = Array.from(brandMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topOperations = Array.from(opMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    isProActive: isPro,
    requestedRange,
    effectiveRange,
    lockedRanges,
    totalOperations: logs.length,
    kmWarningCount,
    topBrands,
    topOperations,
    recentEntries: logs.slice(0, 10).map((l) => ({
      id: l.id,
      vehicleBrand: l.vehicleBrand,
      vehicleModel: l.vehicleModel,
      operationTitle: l.operationTitle,
      partsSummary: l.partsSummary,
      kmWarning: l.kmWarning,
      performedAt: l.performedAt.toISOString(),
    })),
    monthlySummary: latestMonthly
      ? {
          periodMonth: latestMonthly.periodMonth,
          totalWorkOrders: latestMonthly.totalWorkOrders,
          verifiedRecordsCount: latestMonthly.verifiedRecordsCount,
          completedRecallsCount: latestMonthly.completedRecallsCount,
          avgVehicleKm: latestMonthly.avgVehicleKm,
        }
      : null,
  };
}
