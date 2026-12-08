import { describe, expect, it } from "vitest";
import {
  computeAccountBreakdown,
  computeMemberBreakdown,
  computeMonthlySpendBars,
} from "@/domain/analytics";
import { yearMonth } from "@/domain/periods";
import type { ExpenseTransaction } from "@/domain/models";

function tx(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
  return {
    id: crypto.randomUUID(),
    userId: "u1",
    userName: "Ritesh",
    householdId: "",
    title: "Entry",
    amount: 100,
    type: "EXPENSE",
    category: "Groceries",
    accountName: "HDFC",
    paymentMode: "UPI",
    tags: [],
    notes: "",
    visibility: "PERSONAL",
    smsSignature: "",
    linkedSmsSignatures: [],
    rawSmsSender: "",
    rawSmsBody: "",
    rawSmsReceivedAtMillis: 0,
    linkedRawSmsMessages: [],
    referenceNumber: "",
    isExcludedFromExpense: false,
    refundedAmount: 0,
    linkedRefundIds: [],
    refundOfTransactionId: "",
    transactionDateMillis: new Date(2026, 0, 10, 12).getTime(),
    memberUids: [],
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

describe("monthly spend bars", () => {
  it("returns the selected month last with totals", () => {
    const bars = computeMonthlySpendBars(
      [
        tx({ amount: 100, transactionDateMillis: new Date(2026, 0, 5).getTime() }),
        tx({ amount: 50, transactionDateMillis: new Date(2025, 11, 5).getTime() }),
        tx({ amount: 500, type: "INCOME", category: "Salary & Income", transactionDateMillis: new Date(2026, 0, 6).getTime() }),
      ],
      yearMonth(2026, 0),
      3,
    );
    expect(bars.map((bar) => bar.label)).toEqual(["Nov", "Dec", "Jan"]);
    expect(bars[2].isSelected).toBe(true);
    expect(bars[2].expenseTotal).toBe(100);
    expect(bars[2].incomeTotal).toBe(500);
    expect(bars[1].expenseTotal).toBe(50);
    expect(bars[0].expenseTotal).toBe(0);
  });
});

describe("account breakdown", () => {
  it("aggregates expenses per account and computes shares", () => {
    const rows = computeAccountBreakdown([
      tx({ accountName: "HDFC", amount: 100 }),
      tx({ accountName: "HDFC", amount: 100, refundedAmount: 50 }),
      tx({ accountName: "Cash", amount: 150 }),
      tx({ accountName: "HDFC", amount: 999, isExcludedFromExpense: true }),
      tx({ accountName: "HDFC", amount: 500, type: "INCOME", category: "Salary & Income" }),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0].accountName).toBe("HDFC");
    expect(rows[0].total).toBe(150);
    expect(rows[0].count).toBe(2);
    expect(rows[0].share).toBeCloseTo(0.5);
  });
});

describe("member breakdown", () => {
  it("groups by author and marks the current user", () => {
    const rows = computeMemberBreakdown(
      [
        tx({ userName: "Ritesh", amount: 100 }),
        tx({ userName: "Priya", amount: 300 }),
        tx({ userName: "Priya", amount: 100 }),
      ],
      "Ritesh",
    );
    expect(rows[0].displayName).toBe("Priya");
    expect(rows[0].total).toBe(400);
    expect(rows[1].displayName).toBe("Ritesh");
    expect(rows[1].color).toBe("#0D9488");
    expect(rows[0].color).not.toBe(rows[1].color);
  });
});
