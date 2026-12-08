/**
 * Guards the web payloads against the field contracts in the repository's
 * firestore.rules, so Android and web clients can share the same database.
 */
import { describe, expect, it } from "vitest";
import {
  accountPayload,
  categoryBudgetPayload,
  householdCodeIndexPayload,
  householdPayload,
  transactionPayload,
  userProfilePayload,
} from "@/data/firebase/converters";
import type {
  CategoryBudget,
  ExpenseTransaction,
  FinancialAccount,
  Household,
  UserProfile,
} from "@/domain/models";

// Key sets copied from firestore.rules.
const USER_ALLOWED = [
  "uid",
  "email",
  "displayName",
  "photoUrl",
  "activeHouseholdId",
  "personalMonthlyBudget",
  "currencySymbol",
  "createdAt",
  "updatedAt",
];
const USER_REQUIRED = [
  "uid",
  "displayName",
  "personalMonthlyBudget",
  "currencySymbol",
  "createdAt",
  "updatedAt",
];

const EXPENSE_ALLOWED = [
  "userId",
  "userName",
  "householdId",
  "title",
  "amount",
  "type",
  "category",
  "accountName",
  "paymentMode",
  "tags",
  "notes",
  "visibility",
  "smsSignature",
  "linkedSmsSignatures",
  "rawSmsSender",
  "rawSmsBody",
  "rawSmsReceivedAtMillis",
  "linkedRawSmsMessages",
  "referenceNumber",
  "isExcludedFromExpense",
  "refundedAmount",
  "linkedRefundIds",
  "refundOfTransactionId",
  "transactionDateMillis",
  "memberUids",
  "createdAt",
  "updatedAt",
];
const EXPENSE_REQUIRED = [
  "userId",
  "userName",
  "title",
  "amount",
  "type",
  "category",
  "accountName",
  "paymentMode",
  "visibility",
  "transactionDateMillis",
  "createdAt",
  "updatedAt",
];
const SHARED_EXPENSE_REQUIRED = [...EXPENSE_REQUIRED, "householdId", "memberUids"];

const BUDGET_ALLOWED = [
  "userId",
  "householdId",
  "category",
  "monthlyLimit",
  "alertThresholdPercent",
  "memberUids",
  "createdAt",
  "updatedAt",
];
const BUDGET_REQUIRED = [
  "userId",
  "category",
  "monthlyLimit",
  "alertThresholdPercent",
  "createdAt",
  "updatedAt",
];

const ACCOUNT_ALLOWED = [
  "userId",
  "name",
  "bankName",
  "accountType",
  "lastFourDigits",
  "balance",
  "creditLimit",
  "linkedBankAccountId",
  "linkedBankAccountName",
  "monthlySpendLimit",
  "billingCycleDay",
  "spendLimitPeriod",
  "spendLimitStartMillis",
  "spendLimitEndMillis",
  "alertThresholdPercent",
  "isHidden",
  "isSharedVisible",
  "lastBalanceSmsSender",
  "lastBalanceSmsBody",
  "lastBalanceSmsReceivedAtMillis",
  "recentBalanceSmsEntries",
  "createdAt",
  "updatedAt",
];
const ACCOUNT_REQUIRED = [
  "userId",
  "name",
  "bankName",
  "accountType",
  "balance",
  "isSharedVisible",
  "createdAt",
  "updatedAt",
];

const HOUSEHOLD_ALLOWED = [
  "name",
  "ownerUid",
  "joinCode",
  "memberUids",
  "memberNames",
  "memberEmails",
  "invitedEmails",
  "monthlyBudgetLimit",
  "currencySymbol",
  "createdAt",
  "updatedAt",
];
const HOUSEHOLD_REQUIRED = [
  "name",
  "ownerUid",
  "joinCode",
  "memberUids",
  "monthlyBudgetLimit",
  "currencySymbol",
  "createdAt",
  "updatedAt",
];

const CODE_INDEX_ALLOWED = [
  "joinCode",
  "householdId",
  "householdName",
  "ownerUid",
  "createdAt",
  "updatedAt",
];

function withTimestamps(payload: Record<string, unknown>): Record<string, unknown> {
  return { ...payload, createdAt: "timestamp", updatedAt: "timestamp" };
}

function expectKeys(
  payload: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
) {
  const keys = Object.keys(payload);
  expect(keys.filter((key) => !allowed.includes(key))).toEqual([]);
  expect(required.filter((key) => !keys.includes(key))).toEqual([]);
}

const PROFILE: UserProfile = {
  id: "u1",
  uid: "u1",
  email: "a@b.c",
  displayName: "Ritesh",
  photoUrl: "",
  activeHouseholdId: "",
  personalMonthlyBudget: 0,
  currencySymbol: "₹",
  createdAtMillis: null,
  updatedAtMillis: null,
};

const EXPENSE: ExpenseTransaction = {
  id: "e1",
  userId: "u1",
  userName: "Ritesh",
  householdId: "h1",
  title: "Dinner",
  amount: 500,
  type: "EXPENSE",
  category: "Food & Dining",
  accountName: "HDFC",
  paymentMode: "CARD",
  tags: ["family"],
  notes: "",
  visibility: "SHARED",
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
  transactionDateMillis: 1_700_000_000_000,
  memberUids: ["u1", "u2"],
  createdAtMillis: null,
  updatedAtMillis: null,
};

const BUDGET: CategoryBudget = {
  id: "b1",
  userId: "u1",
  householdId: "h1",
  category: "Groceries",
  monthlyLimit: 8000,
  alertThresholdPercent: 80,
  memberUids: ["u1"],
  createdAtMillis: null,
  updatedAtMillis: null,
};

const ACCOUNT: FinancialAccount = {
  id: "a1",
  userId: "u1",
  name: "Cash Wallet",
  bankName: "",
  accountType: "CASH",
  lastFourDigits: "",
  balance: 0,
  creditLimit: 0,
  linkedBankAccountId: "",
  linkedBankAccountName: "",
  monthlySpendLimit: 0,
  billingCycleDay: 1,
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
};

const HOUSEHOLD: Household = {
  id: "h1",
  name: "Sharma Family",
  ownerUid: "u1",
  joinCode: "ABC123",
  memberUids: ["u1"],
  memberNames: { u1: "Ritesh" },
  memberEmails: {},
  invitedEmails: [],
  monthlyBudgetLimit: 45000,
  currencySymbol: "₹",
  createdAtMillis: null,
  updatedAtMillis: null,
};

describe("firestore.rules compatibility", () => {
  it("user profile create payload", () => {
    const payload = withTimestamps(userProfilePayload(PROFILE));
    expectKeys(payload, USER_ALLOWED, USER_REQUIRED);
    expect(payload.uid).toBe("u1");
  });

  it("personal expense create payload", () => {
    const payload = withTimestamps(transactionPayload({ ...EXPENSE, householdId: "" }));
    expectKeys(payload, EXPENSE_ALLOWED, EXPENSE_REQUIRED);
    expect(payload.amount as number).toBeGreaterThan(0);
    expect((payload.title as string).length).toBeLessThanOrEqual(150);
    expect((payload.category as string).length).toBeLessThanOrEqual(60);
  });

  it("shared expense create payload", () => {
    const payload = withTimestamps(transactionPayload(EXPENSE));
    expectKeys(payload, EXPENSE_ALLOWED, SHARED_EXPENSE_REQUIRED);
    expect(payload.householdId).toBe("h1");
    expect(payload.memberUids as string[]).toContain("u1");
  });

  it("category budget payload", () => {
    const payload = withTimestamps(categoryBudgetPayload(BUDGET));
    expectKeys(payload, BUDGET_ALLOWED, BUDGET_REQUIRED);
    expect(payload.monthlyLimit as number).toBeGreaterThan(0);
    expect(payload.alertThresholdPercent as number).toBeGreaterThanOrEqual(1);
    expect(payload.alertThresholdPercent as number).toBeLessThanOrEqual(100);
  });

  it("financial account payload", () => {
    const payload = withTimestamps(accountPayload(ACCOUNT));
    expectKeys(payload, ACCOUNT_ALLOWED, ACCOUNT_REQUIRED);
    expect((payload.name as string).length).toBeGreaterThan(0);
    expect((payload.bankName as string).length).toBeGreaterThan(0);
    expect(typeof payload.isSharedVisible).toBe("boolean");
  });

  it("household and code index payloads", () => {
    const household = withTimestamps(householdPayload(HOUSEHOLD));
    expectKeys(household, HOUSEHOLD_ALLOWED, HOUSEHOLD_REQUIRED);
    expect((household.joinCode as string).length).toBeGreaterThanOrEqual(4);
    expect((household.joinCode as string).length).toBeLessThanOrEqual(12);

    const index = withTimestamps(
      householdCodeIndexPayload({
        id: "ABC123",
        joinCode: "ABC123",
        householdId: "h1",
        householdName: "Sharma Family",
        ownerUid: "u1",
        createdAtMillis: null,
        updatedAtMillis: null,
      }),
    );
    expectKeys(index, CODE_INDEX_ALLOWED, CODE_INDEX_ALLOWED.filter((k) => k !== "createdAt" && k !== "updatedAt"));
  });
});
