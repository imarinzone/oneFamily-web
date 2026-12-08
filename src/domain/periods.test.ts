import { describe, expect, it } from "vitest";
import {
  compareYearMonth,
  computeDateRangeBounds,
  currentYearMonth,
  filterTransactionsByPreset,
  formatDateRangePresetLabel,
  formatYearMonthDisplay,
  nextMonth,
  previousMonth,
  shiftYearMonth,
  yearMonth,
  yearMonthFromMillis,
} from "@/domain/periods";
import type { ExpenseTransaction } from "@/domain/models";

describe("YearMonthPeriod", () => {
  it("shifts across year boundaries", () => {
    expect(previousMonth(yearMonth(2026, 0))).toEqual(yearMonth(2025, 11));
    expect(nextMonth(yearMonth(2025, 11))).toEqual(yearMonth(2026, 0));
    expect(shiftYearMonth(yearMonth(2026, 5), -18)).toEqual(yearMonth(2024, 11));
  });

  it("round-trips millis and compares", () => {
    const millis = new Date(2026, 2, 15).getTime();
    expect(yearMonthFromMillis(millis)).toEqual(yearMonth(2026, 2));
    expect(compareYearMonth(yearMonth(2026, 2), yearMonth(2026, 1))).toBeGreaterThan(0);
    expect(compareYearMonth(yearMonth(2026, 2), yearMonth(2026, 2))).toBe(0);
  });

  it("formats the display label", () => {
    expect(formatYearMonthDisplay(yearMonth(2026, 0))).toBe("Jan 2026");
  });

  it("current() matches the system clock", () => {
    const now = new Date();
    expect(currentYearMonth()).toEqual(yearMonth(now.getFullYear(), now.getMonth()));
  });
});

describe("computeDateRangeBounds", () => {
  it("returns month bounds including leap day", () => {
    const bounds = computeDateRangeBounds("MONTH", yearMonth(2024, 1));
    expect(bounds).not.toBeNull();
    expect(bounds![0]).toBe(new Date(2024, 1, 1, 0, 0, 0, 0).getTime());
    expect(bounds![1]).toBe(new Date(2024, 1, 29, 23, 59, 59, 999).getTime());
  });

  it("uses April-March financial years", () => {
    const reference = new Date(2026, 5, 15).getTime(); // June 2026
    const bounds = computeDateRangeBounds("CURRENT_FY", null, null, reference);
    expect(bounds![0]).toBe(new Date(2026, 3, 1, 0, 0, 0, 0).getTime());
    expect(bounds![1]).toBe(new Date(2027, 2, 31, 23, 59, 59, 999).getTime());
  });

  it("returns null for all time", () => {
    expect(computeDateRangeBounds("ALL_TIME")).toBeNull();
  });

  it("normalizes custom ranges", () => {
    expect(computeDateRangeBounds("CUSTOM", null, [500, 100])).toEqual([100, 500]);
  });
});

describe("filterTransactionsByPreset", () => {
  const makeTx = (millis: number) => ({ transactionDateMillis: millis }) as ExpenseTransaction;
  const jan = new Date(2026, 0, 10).getTime();
  const feb = new Date(2026, 1, 10).getTime();
  const transactions = [makeTx(jan), makeTx(feb)];

  it("filters by month", () => {
    const result = filterTransactionsByPreset(transactions, "MONTH", yearMonth(2026, 0));
    expect(result).toHaveLength(1);
    expect(result[0].transactionDateMillis).toBe(jan);
  });

  it("returns everything for all time", () => {
    expect(filterTransactionsByPreset(transactions, "ALL_TIME")).toHaveLength(2);
  });

  it("filters by financial year", () => {
    const reference = new Date(2026, 5, 15).getTime(); // June 2026 -> FY 2026-27 starts Apr 2026
    const april = makeTx(new Date(2026, 3, 10).getTime());
    const february = makeTx(new Date(2026, 1, 10).getTime());
    const result = filterTransactionsByPreset(
      [april, february],
      "CURRENT_FY",
      null,
      null,
      reference,
    );
    expect(result).toEqual([april]);
  });
});

describe("formatDateRangePresetLabel", () => {
  it("labels months and fiscal years", () => {
    expect(formatDateRangePresetLabel("MONTH", yearMonth(2026, 0))).toBe("Jan 2026");
    expect(formatDateRangePresetLabel("CURRENT_FY", null, null, new Date(2026, 5, 15).getTime())).toBe(
      "FY 2026-27",
    );
    expect(formatDateRangePresetLabel("PAST_FY", null, null, new Date(2026, 5, 15).getTime())).toBe(
      "FY 2025-26",
    );
  });
});
