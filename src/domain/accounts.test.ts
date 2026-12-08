import { describe, expect, it } from "vitest";
import {
  accountSectionType,
  computeAccountPeriodSummary,
  computeBillingCycleBoundsForOffset,
  computeBillingCycleBoundsMillis,
  computeSpendLimitProgress,
  computeTotalBalance,
  formatLimitPeriodLabel,
  normalizeAccountType,
} from "@/domain/accounts";
import type { ExpenseTransaction, FinancialAccount } from "@/domain/models";

function makeAccount(overrides: Partial<FinancialAccount> = {}): FinancialAccount {
  return {
    id: "a1",
    userId: "u1",
    name: "Card",
    bankName: "ICICI",
    accountType: "CREDIT_CARD",
    lastFourDigits: "8890",
    balance: 0,
    creditLimit: 150000,
    linkedBankAccountId: "",
    linkedBankAccountName: "",
    monthlySpendLimit: 0,
    billingCycleDay: 5,
    spendLimitPeriod: "MONTHLY",
    spendLimitStartMillis: 0,
    spendLimitEndMillis: 0,
    alertThresholdPercent: 80,
    isHidden: false,
    isSharedVisible: true,
    lastBalanceSmsSender: "",
    lastBalanceSmsBody: "",
    lastBalanceSmsReceivedAtMillis: 0,
    recentBalanceSmsEntries: [],
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

function makeTransaction(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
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

describe("account types", () => {
  it("normalizes raw types", () => {
    expect(normalizeAccountType("UPI")).toBe("BANK");
    expect(normalizeAccountType("credit_card")).toBe("CREDIT_CARD");
    expect(normalizeAccountType("nonsense")).toBe("BANK");
  });

  it("derives the section from account data", () => {
    expect(accountSectionType(makeAccount({ accountType: "CREDIT_CARD" }))).toBe("CREDIT_CARD");
    expect(accountSectionType(makeAccount({ accountType: "CASH", creditLimit: 0 }))).toBe("WALLET");
    expect(accountSectionType(makeAccount({ accountType: "BANK", creditLimit: 0 }))).toBe("BANK");
    // A linked bank account only promotes accounts with an unknown type.
    expect(
      accountSectionType(
        makeAccount({ accountType: "UNKNOWN", creditLimit: 0, linkedBankAccountId: "bank1" }),
      ),
    ).toBe("DEBIT_CARD");
    expect(accountSectionType(makeAccount({ accountType: "UNKNOWN", creditLimit: 5000 }))).toBe(
      "CREDIT_CARD",
    );
  });
});

describe("billing cycles", () => {
  it("uses the current month cycle once the cycle day is reached", () => {
    const reference = new Date(2026, 0, 5, 10).getTime(); // Jan 5
    const [start, end] = computeBillingCycleBoundsMillis(5, reference);
    expect(start).toBe(new Date(2026, 0, 5, 0, 0, 0, 0).getTime());
    expect(end).toBe(new Date(2026, 1, 4, 23, 59, 59, 999).getTime());
  });

  it("uses the previous month cycle before the cycle day", () => {
    const reference = new Date(2026, 0, 4, 10).getTime();
    const [start, end] = computeBillingCycleBoundsMillis(5, reference);
    expect(start).toBe(new Date(2025, 11, 5, 0, 0, 0, 0).getTime());
    expect(end).toBe(new Date(2026, 0, 4, 23, 59, 59, 999).getTime());
  });

  it("clamps day 31 to short months without gaps", () => {
    const reference = new Date(2024, 1, 15).getTime(); // Feb 15 2024 (leap year)
    const [start, end] = computeBillingCycleBoundsMillis(31, reference);
    expect(start).toBe(new Date(2024, 0, 31, 0, 0, 0, 0).getTime());
    expect(end).toBe(new Date(2024, 1, 28, 23, 59, 59, 999).getTime());
  });

  it("offsets cycles contiguously", () => {
    const reference = new Date(2026, 1, 10).getTime();
    const [, prevEnd] = computeBillingCycleBoundsForOffset(5, -1, reference);
    const [currentStart] = computeBillingCycleBoundsForOffset(5, 0, reference);
    expect(prevEnd + 1).toBe(currentStart);
  });

  it("formats limit labels for cards", () => {
    const label = formatLimitPeriodLabel(
      makeAccount({ billingCycleDay: 5 }),
      new Date(2026, 0, 10).getTime(),
    );
    expect(label).toContain("Cycle Day 5");
  });
});

describe("account period summaries", () => {
  it("aggregates by account name, separating spend and income", () => {
    const summary = computeAccountPeriodSummary(
      [
        makeTransaction({ amount: 100 }),
        makeTransaction({ amount: 50, refundedAmount: 10 }),
        makeTransaction({ amount: 500, type: "INCOME", category: "Salary & Income" }),
        makeTransaction({ amount: 200, isExcludedFromExpense: true }),
        makeTransaction({ amount: 999, accountName: "Other" }),
      ],
      "HDFC",
    );
    expect(summary.spent).toBe(140);
    expect(summary.received).toBe(500);
    expect(summary.net).toBe(360);
    expect(summary.count).toBe(4);
    expect(summary.excludedCount).toBe(1);
  });

  it("computes spend limit progress inside the billing cycle", () => {
    const reference = new Date(2026, 0, 15).getTime();
    const account = makeAccount({
      name: "HDFC",
      accountType: "BANK",
      billingCycleDay: 1,
      monthlySpendLimit: 1000,
    });
    const progress = computeSpendLimitProgress(
      account,
      [
        makeTransaction({ amount: 300, transactionDateMillis: new Date(2026, 0, 10).getTime() }),
        makeTransaction({ amount: 100, transactionDateMillis: new Date(2025, 11, 20).getTime() }),
        makeTransaction({
          amount: 200,
          type: "INCOME",
          category: "Salary & Income",
          transactionDateMillis: new Date(2026, 0, 11).getTime(),
        }),
        makeTransaction({
          amount: 400,
          isExcludedFromExpense: true,
          transactionDateMillis: new Date(2026, 0, 12).getTime(),
        }),
        makeTransaction({
          amount: 50,
          accountName: "Other",
          transactionDateMillis: new Date(2026, 0, 13).getTime(),
        }),
      ],
      reference,
    );
    expect(progress.spent).toBe(300);
    expect(progress.limit).toBe(1000);
    expect(progress.percent).toBeCloseTo(30);
  });

  it("totals wallet and bank balances, skipping cards", () => {
    const accounts = [
      makeAccount({ id: "bank1", accountType: "BANK", balance: 1000 }),
      makeAccount({ id: "wallet1", accountType: "WALLET", balance: 200 }),
      makeAccount({ id: "card1", accountType: "CREDIT_CARD", balance: 5000 }),
      makeAccount({ id: "debit1", accountType: "DEBIT_CARD", linkedBankAccountId: "bank1", balance: 999 }),
      makeAccount({ id: "debit2", accountType: "DEBIT_CARD", linkedBankAccountId: "other", balance: 50 }),
    ];
    expect(computeTotalBalance(accounts)).toBe(1250);
  });
});
