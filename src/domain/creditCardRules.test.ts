import { describe, expect, it } from "vitest";
import {
  defaultRuleLabel,
  evaluateRulesForAccount,
  evaluateSingleRule,
  isLimitExceeded,
  isLimitWarning,
  isTargetReached,
  matchesAccount,
  overAmount,
  progressPercentage,
  remainingAmount,
  resolveRuleWindow,
  type CreditCardSpendRule,
} from "@/domain/creditCardRules";
import type { ExpenseTransaction, FinancialAccount } from "@/domain/models";

const REF = new Date(2026, 1, 10, 12).getTime(); // 10 Feb 2026

function rule(overrides: Partial<CreditCardSpendRule> = {}): CreditCardSpendRule {
  return {
    id: "r1",
    accountId: "acc1",
    accountName: "ICICI Credit Card",
    label: "Annual Spend Target",
    kind: "SPEND_TARGET",
    amount: 100000,
    period: "YEARLY",
    startYear: 2026,
    startMonth: 1,
    startDay: 1,
    quarter: 0,
    durationMonths: 12,
    customStartMillis: 0,
    customEndMillis: 0,
    recurringYearly: true,
    isEnabled: true,
    ...overrides,
  };
}

function account(overrides: Partial<FinancialAccount> = {}): FinancialAccount {
  return {
    id: "acc1",
    userId: "u1",
    name: "ICICI Credit Card",
    bankName: "ICICI Bank",
    accountType: "CREDIT_CARD",
    lastFourDigits: "8890",
    balance: 0,
    creditLimit: 150000,
    linkedBankAccountId: "",
    linkedBankAccountName: "",
    monthlySpendLimit: 50000,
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

function tx(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
  return {
    id: crypto.randomUUID(),
    userId: "u1",
    userName: "Arin",
    householdId: "",
    title: "Amazon",
    amount: 1000,
    type: "EXPENSE",
    category: "Shopping",
    accountName: "ICICI Credit Card",
    paymentMode: "CARD",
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
    transactionDateMillis: REF,
    memberUids: [],
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

describe("resolveRuleWindow", () => {
  it("resolves a calendar-year window", () => {
    const window = resolveRuleWindow(rule(), REF);
    expect(new Date(window.startMillis).getMonth()).toBe(0);
    expect(new Date(window.startMillis).getDate()).toBe(1);
    expect(new Date(window.endMillis).getFullYear()).toBe(2026);
    expect(new Date(window.endMillis).getMonth()).toBe(11);
    expect(window.periodLabel).toContain("2026");
  });

  it("resolves quarters, halves, and months", () => {
    const quarter = resolveRuleWindow(rule({ period: "QUARTERLY" }), REF);
    expect(new Date(quarter.startMillis).getMonth()).toBe(0); // Q1 starts in Jan
    expect(quarter.periodLabel).toContain("Q1 2026 (Auto)");

    const half = resolveRuleWindow(rule({ period: "HALF_YEARLY" }), REF);
    expect(half.periodLabel).toContain("H1 2026 (Auto)");
    expect(new Date(half.endMillis).getMonth()).toBe(5);

    const month = resolveRuleWindow(rule({ period: "MONTHLY", startMonth: 0 }), REF);
    expect(month.periodLabel).toContain("Feb 2026 (Auto)");
    expect(new Date(month.endMillis).getDate()).toBe(28);
  });

  it("resolves custom-duration windows", () => {
    const window = resolveRuleWindow(
      rule({ period: "CUSTOM", startMonth: 2, startDay: 1, durationMonths: 3, recurringYearly: false }),
      REF,
    );
    expect(new Date(window.startMillis).getMonth()).toBe(1);
    expect(new Date(window.endMillis).getMonth()).toBe(3); // Apr 30 inclusive
    expect(window.periodLabel.startsWith("3mo from Feb 2026")).toBe(true);
  });

  it("resolves explicit custom start/end millis", () => {
    const start = new Date(2026, 0, 15).getTime();
    const end = new Date(2026, 2, 15, 23, 59).getTime();
    const window = resolveRuleWindow(
      rule({ period: "CUSTOM", recurringYearly: false, customStartMillis: start, customEndMillis: end }),
      REF,
    );
    expect(window.startMillis).toBe(new Date(2026, 0, 15).getTime());
    expect(window.periodLabel).toBe("Custom");
  });
});

describe("evaluateSingleRule", () => {
  it("sums in-window expenses net of refunds, skipping income and excluded rows", () => {
    const progress = evaluateSingleRule(
      rule(),
      [
        tx({ amount: 1000 }),
        tx({ amount: 500, refundedAmount: 200 }),
        tx({ amount: 900, type: "INCOME", category: "Salary & Income" }),
        tx({ amount: 700, isExcludedFromExpense: true }),
        tx({ amount: 300, transactionDateMillis: new Date(2025, 5, 1).getTime() }),
      ],
      REF,
    );
    expect(progress.spent).toBe(1300);
  });

  it("computes progress helpers", () => {
    const progress = evaluateSingleRule(rule({ amount: 1000, kind: "SPEND_LIMIT" }), [tx({ amount: 850 })], REF);
    expect(progressPercentage(progress)).toBe(85);
    expect(remainingAmount(progress)).toBe(150);
    expect(overAmount(progress)).toBe(0);
    expect(isLimitWarning(progress)).toBe(true);
    expect(isLimitExceeded(progress)).toBe(false);

    const over = evaluateSingleRule(rule({ amount: 1000, kind: "SPEND_LIMIT" }), [tx({ amount: 1200 })], REF);
    expect(isLimitExceeded(over)).toBe(true);
    expect(overAmount(over)).toBe(200);
    expect(isLimitWarning(over)).toBe(false);
  });

  it("marks spend targets as reached", () => {
    const progress = evaluateSingleRule(rule({ amount: 1000 }), [tx({ amount: 1000 })], REF);
    expect(isTargetReached(progress)).toBe(true);
  });
});

describe("evaluateRulesForAccount", () => {
  it("filters disabled/zero rules, matches the account, and sorts targets first", () => {
    const rows = evaluateRulesForAccount(
      account(),
      [
        rule({ id: "limit", kind: "SPEND_LIMIT", period: "MONTHLY" }),
        rule({ id: "target", kind: "SPEND_TARGET", period: "YEARLY" }),
        rule({ id: "off", isEnabled: false }),
        rule({ id: "zero", amount: 0 }),
        rule({ id: "other", accountId: "acc2", accountName: "Other Card" }),
      ],
      [tx({ amount: 500 })],
      REF,
    );
    expect(rows.map((row) => row.rule.id)).toEqual(["target", "limit"]);
    expect(rows[0].spent).toBe(500);
  });
});

describe("matchesAccount", () => {
  it("matches by id, name, or last four digits plus bank", () => {
    expect(matchesAccount(rule(), account())).toBe(true);
    expect(matchesAccount(rule({ accountId: "", accountName: "ICICI Credit Card" }), account())).toBe(true);
    expect(
      matchesAccount(rule({ accountId: "", accountName: "ICICI Bank Card 8890" }), account()),
    ).toBe(true);
    expect(matchesAccount(rule({ accountId: "", accountName: "HDFC Card" }), account())).toBe(false);
  });
});

describe("defaultRuleLabel", () => {
  it("labels rules by kind and period", () => {
    expect(defaultRuleLabel("SPEND_TARGET", "YEARLY")).toBe("Annual Spend Target");
    expect(defaultRuleLabel("SPEND_LIMIT", "QUARTERLY", 2)).toBe("Q2 Spend Limit");
    expect(defaultRuleLabel("SPEND_TARGET", "MONTHLY", 0, 4)).toBe("Apr Spend Target");
    expect(defaultRuleLabel("SPEND_LIMIT", "CUSTOM")).toBe("Custom Spend Limit");
  });
});
