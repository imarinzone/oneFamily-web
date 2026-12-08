import { describe, expect, it } from "vitest";
import type { ExpenseTransaction } from "@/domain/models";
import {
  computeCategoryBreakdown,
  computeMerchantBreakdown,
  computeMonthlySummary,
  countedExpense,
  groupTransactionsByDay,
  isIncomeTransaction,
  matchesSearch,
  merchantKey,
  sortTransactions,
} from "@/domain/ledger";

let nextId = 0;
function tx(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
  nextId += 1;
  return {
    id: `t${nextId}`,
    userId: "u1",
    userName: "Ritesh",
    householdId: "",
    title: "BigBasket",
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

describe("monthly summary", () => {
  it("separates expenses, income, and excluded rows", () => {
    const summary = computeMonthlySummary([
      tx({ amount: 500 }),
      tx({ amount: 300, type: "INCOME", category: "Salary & Income" }),
      tx({ amount: 1000, isExcludedFromExpense: true }),
      tx({ amount: 200, refundedAmount: 50 }),
    ]);
    expect(summary.expenseTotal).toBe(650); // 500 + (200 - 50)
    expect(summary.incomeTotal).toBe(300);
    expect(summary.net).toBe(-350);
    expect(summary.excludedTotal).toBe(1000);
    expect(summary.expenseCount).toBe(2);
    expect(summary.incomeCount).toBe(1);
  });

  it("treats income categories as income even when typed as expense", () => {
    expect(isIncomeTransaction(tx({ type: "EXPENSE", category: "Cashback" }))).toBe(true);
    expect(countedExpense(tx({ type: "EXPENSE", category: "Cashback", amount: 50 }))).toBe(0);
  });
});

describe("category breakdown", () => {
  it("aggregates expenses and ignores income/excluded", () => {
    const rows = computeCategoryBreakdown([
      tx({ category: "Groceries", amount: 100 }),
      tx({ category: "Groceries", amount: 50 }),
      tx({ category: "Food & Dining", amount: 200 }),
      tx({ category: "Salary & Income", amount: 1000, type: "INCOME" }),
      tx({ category: "Shopping", amount: 500, isExcludedFromExpense: true }),
    ]);
    expect(rows.map((row) => row.category)).toEqual(["Food & Dining", "Groceries"]);
    expect(rows[0].total).toBe(200);
    expect(rows[1].count).toBe(2);
    expect(rows[0].share).toBeCloseTo(200 / 350);
  });
});

describe("merchant breakdown", () => {
  it("extracts a merchant key from the title", () => {
    expect(merchantKey("Swiggy Dinner")).toBe("swiggy");
    expect(merchantKey("UPI payment to BigBasket")).toBe("bigbasket");
    expect(merchantKey("1234")).toBe("1234");
  });

  it("groups transactions per merchant", () => {
    const rows = computeMerchantBreakdown([
      tx({ title: "Swiggy Dinner", amount: 300 }),
      tx({ title: "Swiggy Lunch", amount: 200 }),
      tx({ title: "Uber Ride", amount: 150 }),
    ]);
    expect(rows[0].merchant).toBe("swiggy");
    expect(rows[0].count).toBe(2);
    expect(rows[0].total).toBe(500);
  });
});

describe("sorting and search", () => {
  const rows = [
    tx({ title: "A", amount: 10, transactionDateMillis: 1000, category: "Shopping" }),
    tx({ title: "B", amount: 30, transactionDateMillis: 3000, category: "Groceries" }),
    tx({ title: "C", amount: 20, transactionDateMillis: 2000, category: "Food & Dining" }),
  ];

  it("sorts by each option", () => {
    expect(sortTransactions(rows, "DATE_DESC").map((r) => r.title)).toEqual(["B", "C", "A"]);
    expect(sortTransactions(rows, "DATE_ASC").map((r) => r.title)).toEqual(["A", "C", "B"]);
    expect(sortTransactions(rows, "AMOUNT_DESC").map((r) => r.title)).toEqual(["B", "C", "A"]);
    expect(sortTransactions(rows, "AMOUNT_ASC").map((r) => r.title)).toEqual(["A", "C", "B"]);
    expect(sortTransactions(rows, "CATEGORY").map((r) => r.title)).toEqual(["C", "B", "A"]);
  });

  it("matches title, category, account, notes, and tags", () => {
    const row = tx({ title: "DMart", category: "Groceries", notes: "weekly run", tags: ["family"] });
    expect(matchesSearch(row, "dmart")).toBe(true);
    expect(matchesSearch(row, "grocer")).toBe(true);
    expect(matchesSearch(row, "weekly")).toBe(true);
    expect(matchesSearch(row, "family")).toBe(true);
    expect(matchesSearch(row, "nope")).toBe(false);
    expect(matchesSearch(row, "  ")).toBe(true);
  });
});

describe("day grouping", () => {
  it("groups by calendar day, newest first", () => {
    const groups = groupTransactionsByDay([
      tx({ amount: 100, transactionDateMillis: new Date(2026, 0, 10, 9).getTime() }),
      tx({ amount: 50, transactionDateMillis: new Date(2026, 0, 10, 20).getTime() }),
      tx({ amount: 70, transactionDateMillis: new Date(2026, 0, 9, 12).getTime(), type: "INCOME", category: "Salary & Income" }),
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].transactions).toHaveLength(2);
    expect(groups[0].expenseTotal).toBe(150);
    expect(groups[1].incomeTotal).toBe(70);
  });
});
