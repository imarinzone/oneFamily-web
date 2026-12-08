import type { ExpenseTransaction } from "@/domain/models";

const MONTH_SHORT = new Intl.DateTimeFormat("en-US", { month: "short" });
const MONTH_FULL = new Intl.DateTimeFormat("en-US", { month: "long" });
const SHORT_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});
const SHORT_DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

/** A calendar month. `month` is 0-based, matching JavaScript's Date. */
export interface YearMonthPeriod {
  year: number;
  month: number;
}

export function yearMonth(year: number, month: number): YearMonthPeriod {
  return { year, month };
}

export function currentYearMonth(now = new Date()): YearMonthPeriod {
  return { year: now.getFullYear(), month: now.getMonth() };
}

export function yearMonthFromMillis(millis: number): YearMonthPeriod {
  const date = new Date(millis);
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function compareYearMonth(a: YearMonthPeriod, b: YearMonthPeriod): number {
  return a.year !== b.year ? a.year - b.year : a.month - b.month;
}

export function shiftYearMonth(period: YearMonthPeriod, offset: number): YearMonthPeriod {
  const date = new Date(period.year, period.month + offset, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

export function previousMonth(period: YearMonthPeriod): YearMonthPeriod {
  return shiftYearMonth(period, -1);
}

export function nextMonth(period: YearMonthPeriod): YearMonthPeriod {
  return shiftYearMonth(period, 1);
}

export function formatYearMonthDisplay(period: YearMonthPeriod): string {
  return `${MONTH_SHORT.format(new Date(period.year, period.month, 1))} ${period.year}`;
}

export function formatYearMonthFull(period: YearMonthPeriod): string {
  return MONTH_FULL.format(new Date(period.year, period.month, 1));
}

export function formatYearMonthShort(period: YearMonthPeriod): string {
  return MONTH_SHORT.format(new Date(period.year, period.month, 1));
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function formatShortDate(millis: number): string {
  return SHORT_DATE.format(new Date(millis));
}

export function formatShortDateTime(millis: number): string {
  return SHORT_DATE_TIME.format(new Date(millis));
}

// ---------------------------------------------------------------------------
// Date range presets
// ---------------------------------------------------------------------------

export const DATE_RANGE_PRESETS = {
  MONTH: "Current Month",
  CURRENT_FY: "Current FY",
  PAST_FY: "Past FY",
  THIS_YEAR: "This Year",
  PAST_YEAR: "Past Year",
  LAST_30_DAYS: "Last 30 Days",
  LAST_90_DAYS: "Last 3 Months",
  LAST_7_DAYS: "Last 7 Days",
  ALL_TIME: "All Time",
  CUSTOM: "Custom Range",
} as const;

export type DateRangePreset = keyof typeof DATE_RANGE_PRESETS;

export const DATE_RANGE_PRESET_ORDER = Object.keys(DATE_RANGE_PRESETS) as DateRangePreset[];

export type MillisRange = readonly [start: number, end: number];

function dayStart(year: number, month: number, day: number): number {
  return new Date(year, month, day, 0, 0, 0, 0).getTime();
}

function dayEnd(year: number, month: number, day: number): number {
  return new Date(year, month, day, 23, 59, 59, 999).getTime();
}

/**
 * Inclusive millisecond bounds for a preset. Financial years follow the
 * Indian convention: April 1 through March 31.
 */
export function computeDateRangeBounds(
  preset: DateRangePreset,
  selectedPeriod?: YearMonthPeriod | null,
  customRange?: MillisRange | null,
  referenceMillis = Date.now(),
): MillisRange | null {
  const ref = new Date(referenceMillis);
  const currentYear = ref.getFullYear();
  const currentMonth = ref.getMonth();
  const currentFyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;

  switch (preset) {
    case "ALL_TIME":
      return null;
    case "LAST_7_DAYS":
      return [referenceMillis - 7 * 86_400_000, referenceMillis];
    case "LAST_30_DAYS":
      return [referenceMillis - 30 * 86_400_000, referenceMillis];
    case "LAST_90_DAYS":
      return [referenceMillis - 90 * 86_400_000, referenceMillis];
    case "THIS_YEAR":
      return [dayStart(currentYear, 0, 1), dayEnd(currentYear, 11, 31)];
    case "PAST_YEAR": {
      const pastYear = currentYear - 1;
      return [dayStart(pastYear, 0, 1), dayEnd(pastYear, 11, 31)];
    }
    case "CURRENT_FY":
      return [dayStart(currentFyStartYear, 3, 1), dayEnd(currentFyStartYear + 1, 2, 31)];
    case "PAST_FY": {
      const pastFyStart = currentFyStartYear - 1;
      return [dayStart(pastFyStart, 3, 1), dayEnd(currentFyStartYear, 2, 31)];
    }
    case "CUSTOM":
      return customRange
        ? [Math.min(customRange[0], customRange[1]), Math.max(customRange[0], customRange[1])]
        : null;
    case "MONTH": {
      const period = selectedPeriod ?? yearMonthFromMillis(referenceMillis);
      const maxDay = daysInMonth(period.year, period.month);
      return [dayStart(period.year, period.month, 1), dayEnd(period.year, period.month, maxDay)];
    }
  }
}

export function formatDateRangePresetLabel(
  preset: DateRangePreset,
  selectedPeriod?: YearMonthPeriod | null,
  customRange?: MillisRange | null,
  referenceMillis = Date.now(),
): string {
  const ref = new Date(referenceMillis);
  const currentYear = ref.getFullYear();
  const currentMonth = ref.getMonth();
  const currentFyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;

  switch (preset) {
    case "MONTH":
      return formatYearMonthDisplay(selectedPeriod ?? yearMonthFromMillis(referenceMillis));
    case "CURRENT_FY":
      return `FY ${currentFyStartYear}-${String((currentFyStartYear + 1) % 100).padStart(2, "0")}`;
    case "PAST_FY":
      return `FY ${currentFyStartYear - 1}-${String(currentFyStartYear % 100).padStart(2, "0")}`;
    case "THIS_YEAR":
      return `This Year (${currentYear})`;
    case "PAST_YEAR":
      return `Past Year (${currentYear - 1})`;
    case "LAST_7_DAYS":
      return "Last 7 Days";
    case "LAST_30_DAYS":
      return "Last 30 Days";
    case "LAST_90_DAYS":
      return "Last 3 Months";
    case "ALL_TIME":
      return "All Time";
    case "CUSTOM": {
      if (!customRange) return "Custom Range";
      const startLabel = SHORT_DATE.format(new Date(customRange[0]));
      const endLabel = SHORT_DATE.format(new Date(customRange[1]));
      if (startLabel !== endLabel) return `${startLabel} - ${endLabel}`;
      const isToday = startLabel === SHORT_DATE.format(new Date(referenceMillis));
      return isToday
        ? `Today · ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(customRange[0]))}`
        : startLabel;
    }
  }
}

export function filterTransactionsByPreset(
  transactions: ExpenseTransaction[],
  preset: DateRangePreset,
  selectedPeriod?: YearMonthPeriod | null,
  customRange?: MillisRange | null,
  referenceMillis = Date.now(),
): ExpenseTransaction[] {
  if (preset === "ALL_TIME") return transactions;
  if (preset === "MONTH") {
    const target = selectedPeriod ?? yearMonthFromMillis(referenceMillis);
    return transactions.filter(
      (tx) => compareYearMonth(yearMonthFromMillis(tx.transactionDateMillis), target) === 0,
    );
  }
  const bounds = computeDateRangeBounds(preset, selectedPeriod, customRange, referenceMillis);
  if (!bounds) return transactions;
  return transactions.filter(
    (tx) => tx.transactionDateMillis >= bounds[0] && tx.transactionDateMillis <= bounds[1],
  );
}
