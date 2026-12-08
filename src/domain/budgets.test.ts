import { describe, expect, it } from "vitest";
import { computeCategoryBudgetProgress, totalBudgetRemaining } from "@/domain/budgets";
import { yearMonth } from "@/domain/periods";
import type { CategoryBudget, ExpenseTransaction } from "@/domain/models";

function budget(overrides: Partial<CategoryBudget> = {}): CategoryBudget {
  return {
    id: crypto.randomUUID(),
    userId: "u1",
    householdId: "h1",
    category: "Groceries",
    monthlyLimit: 1000,
    alertThresholdPercent: 80,
    memberUids: [],
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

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

const JANUARY = yearMonth(2026, 0);

describe("category budget progress", () => {
  it("computes spent, percent, and alert states for the month", () => {
    const rows = computeCategoryBudgetProgress(
      [budget({ category: "Groceries", monthlyLimit: 100 }), budget({ category: "Shopping", monthlyLimit: 1000 })],
      [
        tx({ category: "Groceries", amount: 90 }),
        tx({ category: "Shopping", amount: 200 }),
        tx({ category: "Shopping", amount: 200, transactionDateMillis: new Date(2025, 11, 10).getTime() }),
        tx({ category: "Shopping", amount: 500, isExcludedFromExpense: true }),
      ],
      JANUARY,
    );
    const groceries = rows.find((row) => row.category === "Groceries")!;
    expect(groceries.spent).toBe(90);
    expect(groceries.percent).toBeCloseTo(90);
    expect(groceries.isNearAlert).toBe(true);
    expect(groceries.isOverBudget).toBe(false);

    const shopping = rows.find((row) => row.category === "Shopping")!;
    expect(shopping.spent).toBe(200);
    expect(shopping.isNearAlert).toBe(false);
    expect(rows[0].category).toBe("Groceries");
  });

  it("flags over-budget categories", () => {
    const [row] = computeCategoryBudgetProgress(
      [budget({ monthlyLimit: 50 })],
      [tx({ amount: 75 })],
      JANUARY,
    );
    expect(row.isOverBudget).toBe(true);
    expect(row.isNearAlert).toBe(false);
  });

  it("sums remaining budget", () => {
    const rows = computeCategoryBudgetProgress(
      [budget({ monthlyLimit: 1000 }), budget({ category: "Food & Dining", monthlyLimit: 500 })],
      [tx({ amount: 200 })],
      JANUARY,
    );
    expect(totalBudgetRemaining(rows)).toBe(1300);
  });
});
