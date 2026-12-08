import { describe, expect, it } from "vitest";
import {
  classifyLink,
  findOriginalExpense,
  isSameMerchantForLink,
  linkRefund,
  rankLinkCandidates,
  unlinkRefund,
} from "@/domain/refunds";
import type { ExpenseTransaction } from "@/domain/models";

const BASE_TIME = new Date(2026, 0, 10, 12).getTime();

function tx(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
  return {
    id: crypto.randomUUID(),
    userId: "u1",
    userName: "Ritesh",
    householdId: "",
    title: "Amazon",
    amount: 500,
    type: "EXPENSE",
    category: "Shopping",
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

describe("isSameMerchantForLink", () => {
  it("matches equal and prefixed names", () => {
    expect(isSameMerchantForLink("Amazon", "amazon")).toBe(true);
    expect(isSameMerchantForLink("Amazon Pay", "amazon")).toBe(true);
    expect(isSameMerchantForLink("BigBasket", "bigbasket fresh")).toBe(true);
  });

  it("rejects unrelated names and stop words", () => {
    expect(isSameMerchantForLink("Swiggy", "Zomato")).toBe(false);
    expect(isSameMerchantForLink("UPI payment", "UPI transfer")).toBe(false);
    expect(isSameMerchantForLink("", "Amazon")).toBe(false);
  });
});

describe("rankLinkCandidates", () => {
  it("puts the latest same-merchant entry first", () => {
    const source = tx();
    const olderSame = tx({ transactionDateMillis: BASE_TIME - 5 * 86400000 });
    const newerSame = tx({ transactionDateMillis: BASE_TIME - 86400000 });
    const other = tx({ title: "Zomato", transactionDateMillis: BASE_TIME });
    const ranked = rankLinkCandidates(source, [olderSame, other, newerSame]);
    expect(ranked[0].id).toBe(newerSame.id);
  });

  it("filters by the search query", () => {
    const source = tx();
    const zomato = tx({ title: "Zomato", amount: 250 });
    const candidate = tx({ title: "Amazon Refund", type: "INCOME" });
    expect(rankLinkCandidates(source, [zomato, candidate], "amazon")).toEqual([candidate]);
    expect(rankLinkCandidates(source, [zomato, candidate], "250")).toEqual([zomato]);
  });
});

describe("classifyLink", () => {
  it("detects refunds, duplicates, and existing links", () => {
    const expense = tx();
    const income = tx({ type: "INCOME", category: "Refund" });
    const duplicate = tx({ title: "Amazon" });
    expect(classifyLink(expense, income)).toBe("refund");
    expect(classifyLink(expense, duplicate)).toBe("duplicate");
    expect(
      classifyLink(expense, { ...income, refundOfTransactionId: expense.id }),
    ).toBe("already-linked");
  });
});

describe("linkRefund / unlinkRefund", () => {
  it("reduces the expense and marks the refund credit", () => {
    const original = tx({ amount: 500 });
    const refund = tx({ type: "INCOME", category: "Salary & Income", amount: 200 });
    const result = linkRefund(refund, original);

    expect(result.original.refundedAmount).toBe(200);
    expect(result.original.linkedRefundIds).toEqual([refund.id]);
    expect(result.refund.refundOfTransactionId).toBe(original.id);
    expect(result.refund.isExcludedFromExpense).toBe(true);
    expect(result.refund.category).toBe("Refund");
  });

  it("caps the refunded amount at the original spend", () => {
    const original = tx({ amount: 500, refundedAmount: 450 });
    const refund = tx({ type: "INCOME", amount: 200 });
    expect(linkRefund(refund, original).original.refundedAmount).toBe(500);
  });

  it("keeps a meaningful refund category", () => {
    const original = tx();
    const refund = tx({ type: "INCOME", category: "Shopping", amount: 100 });
    expect(linkRefund(refund, original).refund.category).toBe("Shopping");
  });

  it("restores both sides when unlinking", () => {
    const original = tx({ amount: 500 });
    const refund = tx({ type: "INCOME", amount: 200 });
    const linked = linkRefund(refund, original);
    const unlinked = unlinkRefund(linked.refund, linked.original);

    expect(unlinked.original?.refundedAmount).toBe(0);
    expect(unlinked.original?.linkedRefundIds).toEqual([]);
    expect(unlinked.refund.refundOfTransactionId).toBe("");
    expect(unlinked.refund.isExcludedFromExpense).toBe(false);
  });

  it("keeps other linked refunds when unlinking one", () => {
    const original = tx({ amount: 500, refundedAmount: 300, linkedRefundIds: ["a", "b"] });
    const refund = tx({ id: "a", type: "INCOME", amount: 100 });
    const unlinked = unlinkRefund(refund, original);
    expect(unlinked.original?.refundedAmount).toBe(200);
    expect(unlinked.original?.linkedRefundIds).toEqual(["b"]);
  });

  it("finds the original expense by id", () => {
    const original = tx();
    const refund = tx({ type: "INCOME", refundOfTransactionId: original.id });
    expect(findOriginalExpense(refund, [original, refund])?.id).toBe(original.id);
  });
});
