export const DEFAULT_INTERVAL_MONTHS = 12;
export const DEFAULT_INTERVAL_KM = 15000;
export const UPCOMING_WINDOW_DAYS = 30;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface MaintenanceReminderCandidate {
  maintenanceRecordId: string;
  vehicleId: string;
  vehicleLabel: string;
  title: string;
  kmAtService: number;
  performedAt: string;
  previousKm: number | null;
  previousPerformedAt: string | null;
  recordCount: number;
  hasCustomerPhone: boolean;
}

export interface SentReminderItem {
  id: string;
  reason: string;
  channel: string;
  status: string;
  recommendedDate: string | null;
  sentAt: string | null;
  vehicleLabel: string;
}

export interface MaintenanceEstimate {
  lastServiceDate: Date;
  lastKm: number;
  intervalMonths: number;
  intervalKm: number;
  targetKm: number;
  standardDate: Date;
  estimatedKmDate: Date | null;
  recommendedDate: Date;
  recommendedDateInput: string;
  usedAverage: boolean;
  dailyAvgKm: number | null;
  monthlyAvgKm: number | null;
  daysUntilRecommended: number;
  isUpcoming: boolean;
}

function addMonthsSafe(base: Date, months: number): Date {
  const result = new Date(base.getTime());
  const expectedDay = result.getDate();
  result.setMonth(result.getMonth() + months);
  if (result.getDate() < expectedDay) {
    result.setDate(0);
  }
  return result;
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getTime() + days * MS_PER_DAY);
}

export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatTrDate(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function calculateMaintenanceEstimate(params: {
  performedAt: string | Date;
  kmAtService: number;
  previousPerformedAt?: string | Date | null;
  previousKm?: number | null;
  intervalMonths?: number;
  intervalKm?: number;
  now?: Date;
}): MaintenanceEstimate {
  const lastServiceDate = new Date(params.performedAt);
  const safeLastDate = Number.isNaN(lastServiceDate.getTime())
    ? new Date()
    : lastServiceDate;

  const intervalMonths = Math.min(
    60,
    Math.max(1, Math.round(params.intervalMonths ?? DEFAULT_INTERVAL_MONTHS))
  );
  const intervalKm = Math.min(
    100000,
    Math.max(1000, Math.round(params.intervalKm ?? DEFAULT_INTERVAL_KM))
  );

  const targetKm = params.kmAtService + intervalKm;
  const standardDate = addMonthsSafe(safeLastDate, intervalMonths);

  let usedAverage = false;
  let dailyAvgKm: number | null = null;
  let monthlyAvgKm: number | null = null;
  let estimatedKmDate: Date | null = null;
  let recommendedDate = standardDate;

  if (
    params.previousPerformedAt &&
    params.previousKm !== null &&
    params.previousKm !== undefined
  ) {
    const prevDate = new Date(params.previousPerformedAt);
    const daysDiff = Math.round(
      (safeLastDate.getTime() - prevDate.getTime()) / MS_PER_DAY
    );
    const kmDiff = params.kmAtService - params.previousKm;

    if (!Number.isNaN(prevDate.getTime()) && daysDiff >= 1 && kmDiff > 0) {
      dailyAvgKm = kmDiff / daysDiff;
      monthlyAvgKm = Math.max(1, Math.round(dailyAvgKm * 30));
      const daysForInterval = Math.max(1, Math.round(intervalKm / dailyAvgKm));
      estimatedKmDate = addDays(safeLastDate, daysForInterval);
      recommendedDate =
        estimatedKmDate.getTime() < standardDate.getTime()
          ? estimatedKmDate
          : standardDate;
      usedAverage = true;
    }
  }

  const now = params.now ?? new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const recStart = new Date(
    recommendedDate.getFullYear(),
    recommendedDate.getMonth(),
    recommendedDate.getDate()
  );
  const daysUntilRecommended = Math.ceil(
    (recStart.getTime() - todayStart.getTime()) / MS_PER_DAY
  );

  return {
    lastServiceDate: safeLastDate,
    lastKm: params.kmAtService,
    intervalMonths,
    intervalKm,
    targetKm,
    standardDate,
    estimatedKmDate,
    recommendedDate,
    recommendedDateInput: toDateInputValue(recommendedDate),
    usedAverage,
    dailyAvgKm,
    monthlyAvgKm,
    daysUntilRecommended,
    isUpcoming: daysUntilRecommended <= UPCOMING_WINDOW_DAYS,
  };
}

export function buildReminderMessage(params: {
  lastServiceDate: Date | string;
  recommendedDate: Date | string;
  targetKm: number;
  monthlyAvgKm: number | null;
}): string {
  const recDateLabel = formatTrDate(params.recommendedDate);
  const kmLabel = params.targetKm.toLocaleString("tr-TR");

  if (params.monthlyAvgKm && params.monthlyAvgKm > 0) {
    const avgLabel = params.monthlyAvgKm.toLocaleString("tr-TR");
    return `Merhaba, son bakım ortalamanıza göre aylık yaklaşık ${avgLabel} km yol yapıyorsunuz. Bir sonraki periyodik bakımınız ${recDateLabel} civarında veya ${kmLabel} km'de yaklaşmış olabilir. Kilometre ve bakım sürenizi kontrol etmenizi öneririz.`;
  }

  const lastDateLabel = formatTrDate(params.lastServiceDate);
  return `Merhaba, ${lastDateLabel} tarihli bakımınız baz alındığında bir sonraki periyodik bakımınız ${recDateLabel} civarında veya ${kmLabel} km'de yaklaşmış olabilir. Kilometre ve bakım sürenizi kontrol etmenizi öneririz.`;
}
