import { describe, expect, it } from "vitest";
import { findDuplicateCandidates, mergeDuplicate } from "@/domain/duplicates";
import type { ExpenseTransaction } from "@/domain/models";

const BASE_TIME = new Date(2026, 0, 10, 12).getTime();

function tx(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
  return {
    id: crypto.randomUUID(),
    userId: "u1",
    userName: "Ritesh",
    householdId: "",
    title: "BigBasket",
    amount: 500,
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
    transactionDateMillis: BASE_TIME,
    memberUids: [],
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

describe("duplicate detection", () => {
  it("finds same-amount transactions within the window, ranked by time", () => {
    const target = tx();
    const near = tx({ transactionDateMillis: BASE_TIME + 60_000 });
    const far = tx({ transactionDateMillis: BASE_TIME + 2 * 86_400_000 });
    const candidates = findDuplicateCandidates([near, far], target);
    expect(candidates.map((row) => row.transaction.id)).toEqual([near.id, far.id]);
  });

  it("ignores different amounts, directions, and old rows", () => {
    const target = tx();
    const differentAmount = tx({ amount: 700 });
    const income = tx({ type: "INCOME", category: "Salary & Income" });
    const old = tx({ transactionDateMillis: BASE_TIME - 4 * 86_400_000 });
    const self = target;
    expect(findDuplicateCandidates([differentAmount, income, old, self], target)).toEqual([]);
  });

  it("tolerates tiny amount differences", () => {
    const target = tx({ amount: 1000 });
    const close = tx({ amount: 1010 });
    const far = tx({ amount: 1100 });
    const candidates = findDuplicateCandidates([close, far], target);
    expect(candidates).toHaveLength(1);
    expect(candidates[0].transaction.id).toBe(close.id);
  });
});

describe("mergeDuplicate", () => {
  it("keeps the primary entry and retains SMS signatures and tags", () => {
    const primary = tx({ smsSignature: "sms_a", linkedSmsSignatures: ["sms_b"], tags: ["monthly"] });
    const duplicate = tx({ smsSignature: "sms_c", linkedSmsSignatures: ["sms_b", "sms_d"], tags: ["family"] });
    const merged = mergeDuplicate(primary, duplicate);
    expect(merged.id).toBe(primary.id);
    expect(merged.title).toBe(primary.title);
    expect(merged.linkedSmsSignatures).toEqual(["sms_a", "sms_c", "sms_b", "sms_d"]);
    expect(merged.tags).toContain("linked-duplicate");
    expect(merged.tags).toContain("monthly");
    expect(merged.tags).toContain("family");
  });
});
