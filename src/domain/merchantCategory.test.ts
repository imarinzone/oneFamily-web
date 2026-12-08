import { describe, expect, it } from "vitest";
import { findMatchingOlderTransactions, normalizeMerchantKey } from "@/domain/merchantCategory";
import type { ExpenseTransaction } from "@/domain/models";

const DAY = 86_400_000;
const NOW = new Date(2026, 1, 10, 12).getTime();

function tx(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
  return {
    id: crypto.randomUUID(),
    userId: "u1",
    userName: "Ritesh",
    householdId: "",
    title: "Swiggy",
    amount: 300,
    type: "EXPENSE",
    category: "Unknown",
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
    transactionDateMillis: NOW,
    memberUids: [],
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

describe("normalizeMerchantKey", () => {
  it("trims, collapses whitespace, and lowercases", () => {
    expect(normalizeMerchantKey("  Swiggy   India ")).toBe("swiggy india");
  });
});

describe("findMatchingOlderTransactions", () => {
  it("returns older same-merchant rows that differ in category", () => {
    const updated = tx({ category: "Food & Dining" });
    const older = tx({ transactionDateMillis: NOW - 5 * DAY });
    const sameCategory = tx({ transactionDateMillis: NOW - 6 * DAY, category: "Food & Dining" });
    const newer = tx({ transactionDateMillis: NOW + DAY });
    const otherMerchant = tx({ title: "Zomato", transactionDateMillis: NOW - DAY });

    const result = findMatchingOlderTransactions(
      [older, sameCategory, newer, otherMerchant],
      updated,
      "Food & Dining",
    );
    expect(result.map((row) => row.id)).toEqual([older.id]);
  });

  it("matches case-insensitively and ignores category names as merchants", () => {
    const updated = tx({ title: "  swiggy  ", category: "Food & Dining" });
    const older = tx({ title: "SWIGGY", category: "Groceries", transactionDateMillis: NOW - DAY });
    expect(findMatchingOlderTransactions([older], updated, "Food & Dining")).toEqual([older]);

    const generic = tx({ title: "Groceries", category: "Food & Dining" });
    expect(findMatchingOlderTransactions([older], generic, "Food & Dining")).toEqual([]);
  });
});
