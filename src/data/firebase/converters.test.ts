import { describe, expect, it } from "vitest";
import {
  accountPayload,
  asNumber,
  asStringArray,
  categoryBudgetPayload,
  householdPayload,
  timestampToMillis,
  transactionFromDoc,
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

function makeTransaction(overrides: Partial<ExpenseTransaction> = {}): ExpenseTransaction {
  return {
    id: "tx1",
    userId: "user1",
    userName: "Ritesh",
    householdId: "",
    title: "",
    amount: 0,
    type: "EXPENSE",
    category: "general",
    accountName: "",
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
    transactionDateMillis: 0,
    memberUids: [],
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

const PROFILE: UserProfile = {
  id: "user1",
  uid: "user1",
  email: "a@b.c",
  displayName: "Ritesh",
  photoUrl: "",
  activeHouseholdId: "",
  personalMonthlyBudget: 0,
  currencySymbol: "₹",
  createdAtMillis: null,
  updatedAtMillis: null,
};

const ACCOUNT: FinancialAccount = {
  id: "acc1",
  userId: "user1",
  name: "Cash",
  bankName: "",
  accountType: "CASH",
  lastFourDigits: "",
  balance: 10,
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

const BUDGET: CategoryBudget = {
  id: "b1",
  userId: "user1",
  householdId: "h1",
  category: "Groceries",
  monthlyLimit: 5000,
  alertThresholdPercent: 80,
  memberUids: [],
  createdAtMillis: null,
  updatedAtMillis: null,
};

const HOUSEHOLD: Household = {
  id: "h1",
  name: "Sharma Family",
  ownerUid: "user1",
  joinCode: "ABC123",
  memberUids: ["user1"],
  memberNames: { user1: "Ritesh" },
  memberEmails: {},
  invitedEmails: [],
  monthlyBudgetLimit: 45000,
  currencySymbol: "₹",
  createdAtMillis: null,
  updatedAtMillis: null,
};

describe("timestamp and coercion helpers", () => {
  it("converts Firestore timestamps", () => {
    expect(timestampToMillis({ toMillis: () => 1234 })).toBe(1234);
    expect(timestampToMillis({ seconds: 2 })).toBe(2000);
    expect(timestampToMillis(null)).toBeNull();
    expect(timestampToMillis({})).toBeNull();
  });

  it("coerces untrusted values", () => {
    expect(asNumber("nope", 7)).toBe(7);
    expect(asStringArray(["a", 1, "b"])).toEqual(["a", "b"]);
  });
});

describe("transaction payloads", () => {
  it("sanitizes values to satisfy the rules", () => {
    const payload = transactionPayload(makeTransaction());
    expect(payload.amount).toBe(0.01);
    expect(payload.title).toBe("Unknown");
    expect(payload.accountName).toBe("Cash");
    expect(payload.userName).toBe("Ritesh");
    expect(payload.category).toBe("Unknown");
    expect(payload.transactionDateMillis).toBe(1);
  });

  it("caps lists and long text", () => {
    const payload = transactionPayload(
      makeTransaction({
        tags: Array.from({ length: 15 }, (_, i) => `#tag${i}`),
        notes: "x".repeat(800),
        linkedSmsSignatures: Array.from({ length: 30 }, (_, i) => `sig${i}`),
        rawSmsSender: "",
        rawSmsBody: "",
        rawSmsReceivedAtMillis: 0,
        linkedRawSmsMessages: [],
        refundedAmount: 500,
        amount: 100,
      }),
    );
    expect(payload.tags).toHaveLength(10);
    expect((payload.notes as string).length).toBe(500);
    expect(payload.linkedSmsSignatures).toHaveLength(20);
    expect(payload.refundedAmount).toBe(100);
  });

  it("round-trips through a document snapshot", () => {
    const original = makeTransaction({
      title: "BigBasket",
      amount: 2340,
      category: "Groceries",
      visibility: "SHARED",
      householdId: "h1",
      memberUids: ["user1", "member2"],
      transactionDateMillis: 1_700_000_000_000,
    });
    const payload = transactionPayload(original);
    const restored = transactionFromDoc("tx1", {
      ...payload,
      createdAt: { toMillis: () => 1000 },
      updatedAt: { toMillis: () => 2000 },
    });
    expect(restored.title).toBe("BigBasket");
    expect(restored.amount).toBe(2340);
    expect(restored.category).toBe("Groceries");
    expect(restored.visibility).toBe("SHARED");
    expect(restored.memberUids).toEqual(["user1", "member2"]);
    expect(restored.createdAtMillis).toBe(1000);
    expect(restored.updatedAtMillis).toBe(2000);
  });
});

describe("other payloads", () => {
  it("builds a valid user profile payload", () => {
    const payload = userProfilePayload(PROFILE);
    expect(payload.uid).toBe("user1");
    expect(payload.currencySymbol).toBe("₹");
  });

  it("falls back to a bank name for accounts", () => {
    expect(accountPayload(ACCOUNT).bankName).toBe("Cash");
    expect(accountPayload({ ...ACCOUNT, accountType: "BANK" }).bankName).toBe("Bank");
    expect(accountPayload({ ...ACCOUNT, bankName: "HDFC" }).bankName).toBe("HDFC");
  });

  it("clamps budgets and households", () => {
    expect(categoryBudgetPayload({ ...BUDGET, monthlyLimit: 0 }).monthlyLimit).toBe(0.01);
    expect(
      categoryBudgetPayload({ ...BUDGET, alertThresholdPercent: 250 }).alertThresholdPercent,
    ).toBe(100);
    expect(householdPayload(HOUSEHOLD).joinCode).toBe("ABC123");
  });
});
