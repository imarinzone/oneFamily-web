import type {
  CategoryBudget,
  ExpenseTransaction,
  FinancialAccount,
  Household,
  HouseholdCodeIndex,
  PaymentMode,
  UserProfile,
} from "@/domain/models";
import { normalizeCategory } from "@/domain/categories";

/** Raw Firestore document data (untrusted). */
export type FirestoreData = Record<string, unknown>;

// ---------------------------------------------------------------------------
// Safe coercion helpers for untrusted Firestore reads
// ---------------------------------------------------------------------------

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function asStringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") result[key] = entry;
  }
  return result;
}

function isTimestampLike(value: unknown): value is { toMillis: () => number } {
  return (
    typeof value === "object" &&
    value !== null &&
    "toMillis" in value &&
    typeof value.toMillis === "function"
  );
}

/** Firestore Timestamp -> epoch millis, tolerating missing/estimate values. */
export function timestampToMillis(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === "number") return value;
  if (isTimestampLike(value)) {
    try {
      return value.toMillis();
    } catch {
      return null;
    }
  }
  if (typeof value === "object" && "seconds" in value) {
    return asNumber(value.seconds) * 1000;
  }
  return null;
}

function clean(value: string, max: number, fallback: string): string {
  const trimmed = value.trim();
  return (trimmed || fallback).slice(0, max);
}

// ---------------------------------------------------------------------------
// Document -> domain
// ---------------------------------------------------------------------------

export function userProfileFromDoc(id: string, data: FirestoreData): UserProfile {
  return {
    id,
    uid: asString(data.uid, id),
    email: asString(data.email),
    displayName: asString(data.displayName, "Family Member"),
    photoUrl: asString(data.photoUrl),
    activeHouseholdId: asString(data.activeHouseholdId),
    personalMonthlyBudget: asNumber(data.personalMonthlyBudget),
    currencySymbol: asString(data.currencySymbol, "₹"),
    createdAtMillis: timestampToMillis(data.createdAt),
    updatedAtMillis: timestampToMillis(data.updatedAt),
  };
}

const PAYMENT_MODES: readonly PaymentMode[] = ["UPI", "BANK", "CARD", "WALLET", "CASH"];

function asPaymentMode(value: unknown): PaymentMode {
  return PAYMENT_MODES.includes(value as PaymentMode) ? (value as PaymentMode) : "UPI";
}

export function transactionFromDoc(id: string, data: FirestoreData): ExpenseTransaction {
  const type = asString(data.type, "EXPENSE") === "INCOME" ? "INCOME" : "EXPENSE";
  const visibility = asString(data.visibility, "SHARED") === "PERSONAL" ? "PERSONAL" : "SHARED";
  return {
    id,
    userId: asString(data.userId),
    userName: asString(data.userName, "Family Member"),
    householdId: asString(data.householdId),
    title: asString(data.title, "Transaction"),
    amount: asNumber(data.amount),
    type,
    category: normalizeCategory(asString(data.category, "Unknown")),
    accountName: asString(data.accountName, "Cash"),
    paymentMode: asPaymentMode(data.paymentMode),
    tags: asStringArray(data.tags),
    notes: asString(data.notes),
    visibility,
    smsSignature: asString(data.smsSignature),
    linkedSmsSignatures: asStringArray(data.linkedSmsSignatures),
    rawSmsSender: asString(data.rawSmsSender),
    rawSmsBody: asString(data.rawSmsBody),
    rawSmsReceivedAtMillis: asNumber(data.rawSmsReceivedAtMillis),
    linkedRawSmsMessages: asStringArray(data.linkedRawSmsMessages),
    referenceNumber: asString(data.referenceNumber),
    isExcludedFromExpense: asBoolean(data.isExcludedFromExpense),
    refundedAmount: asNumber(data.refundedAmount),
    linkedRefundIds: asStringArray(data.linkedRefundIds),
    refundOfTransactionId: asString(data.refundOfTransactionId),
    transactionDateMillis: asNumber(data.transactionDateMillis, Date.now()),
    memberUids: asStringArray(data.memberUids),
    createdAtMillis: timestampToMillis(data.createdAt),
    updatedAtMillis: timestampToMillis(data.updatedAt),
  };
}

export function categoryBudgetFromDoc(id: string, data: FirestoreData): CategoryBudget {
  return {
    id,
    userId: asString(data.userId),
    householdId: asString(data.householdId),
    category: normalizeCategory(asString(data.category, "Unknown")),
    monthlyLimit: asNumber(data.monthlyLimit),
    alertThresholdPercent: asNumber(data.alertThresholdPercent, 80),
    memberUids: asStringArray(data.memberUids),
    createdAtMillis: timestampToMillis(data.createdAt),
    updatedAtMillis: timestampToMillis(data.updatedAt),
  };
}

export function financialAccountFromDoc(id: string, data: FirestoreData): FinancialAccount {
  return {
    id,
    userId: asString(data.userId),
    name: asString(data.name, "Account"),
    bankName: asString(data.bankName),
    accountType: asString(data.accountType, "BANK"),
    lastFourDigits: asString(data.lastFourDigits),
    balance: asNumber(data.balance),
    creditLimit: asNumber(data.creditLimit),
    linkedBankAccountId: asString(data.linkedBankAccountId),
    linkedBankAccountName: asString(data.linkedBankAccountName),
    monthlySpendLimit: asNumber(data.monthlySpendLimit),
    billingCycleDay: Math.min(Math.max(asNumber(data.billingCycleDay, 1), 1), 31),
    spendLimitPeriod: asString(data.spendLimitPeriod, "MONTHLY"),
    spendLimitStartMillis: asNumber(data.spendLimitStartMillis),
    spendLimitEndMillis: asNumber(data.spendLimitEndMillis),
    alertThresholdPercent: asNumber(data.alertThresholdPercent, 80),
    isHidden: asBoolean(data.isHidden),
    isSharedVisible: asBoolean(data.isSharedVisible, true),
    lastBalanceSmsSender: asString(data.lastBalanceSmsSender),
    lastBalanceSmsBody: asString(data.lastBalanceSmsBody),
    lastBalanceSmsReceivedAtMillis: asNumber(data.lastBalanceSmsReceivedAtMillis),
    recentBalanceSmsEntries: asStringArray(data.recentBalanceSmsEntries).slice(0, 3),
    createdAtMillis: timestampToMillis(data.createdAt),
    updatedAtMillis: timestampToMillis(data.updatedAt),
  };
}

export function householdFromDoc(id: string, data: FirestoreData): Household {
  return {
    id,
    name: asString(data.name, "Family Budget"),
    ownerUid: asString(data.ownerUid),
    joinCode: asString(data.joinCode),
    memberUids: asStringArray(data.memberUids),
    memberNames: asStringMap(data.memberNames),
    memberEmails: asStringMap(data.memberEmails),
    invitedEmails: asStringArray(data.invitedEmails),
    monthlyBudgetLimit: asNumber(data.monthlyBudgetLimit),
    currencySymbol: asString(data.currencySymbol, "₹"),
    createdAtMillis: timestampToMillis(data.createdAt),
    updatedAtMillis: timestampToMillis(data.updatedAt),
  };
}

export function householdCodeIndexFromDoc(id: string, data: FirestoreData): HouseholdCodeIndex {
  return {
    id,
    joinCode: asString(data.joinCode, id),
    householdId: asString(data.householdId),
    householdName: asString(data.householdName),
    ownerUid: asString(data.ownerUid),
    createdAtMillis: timestampToMillis(data.createdAt),
    updatedAtMillis: timestampToMillis(data.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// Domain -> document payloads (timestamps are added by the repository)
// ---------------------------------------------------------------------------

function sanitizeTags(tags: string[]): string[] {
  return tags
    .map((tag) => tag.trim().replace(/^#/, ""))
    .filter(Boolean)
    .slice(0, 10)
    .map((tag) => tag.slice(0, 40));
}

export function transactionPayload(tx: ExpenseTransaction): FirestoreData {
  const category = clean(normalizeCategory(tx.category), 60, "Unknown");
  const payload: FirestoreData = {
    userId: tx.userId,
    userName: clean(tx.userName, 100, "Family Member"),
    householdId: tx.householdId.slice(0, 128),
    title: clean(tx.title, 150, category),
    amount: Math.max(tx.amount, 0.01),
    type: tx.type === "INCOME" ? "INCOME" : "EXPENSE",
    category,
    accountName: clean(tx.accountName, 100, "Cash"),
    paymentMode: asPaymentMode(tx.paymentMode),
    tags: sanitizeTags(tx.tags),
    notes: tx.notes.trim().slice(0, 500),
    visibility: tx.visibility === "SHARED" ? "SHARED" : "PERSONAL",
    smsSignature: tx.smsSignature.slice(0, 200),
    linkedSmsSignatures: tx.linkedSmsSignatures
      .map((sig) => sig.trim().slice(0, 200))
      .filter(Boolean)
      .slice(0, 20),
    rawSmsSender: (tx.rawSmsSender ?? "").slice(0, 100),
    rawSmsBody: (tx.rawSmsBody ?? "").slice(0, 2000),
    rawSmsReceivedAtMillis: Math.max(tx.rawSmsReceivedAtMillis ?? 0, 0),
    linkedRawSmsMessages: (tx.linkedRawSmsMessages ?? [])
      .map((raw) => raw.trim().slice(0, 2200))
      .filter(Boolean)
      .slice(0, 20),
    referenceNumber: tx.referenceNumber.slice(0, 100),
    isExcludedFromExpense: tx.isExcludedFromExpense,
    refundedAmount: Math.min(Math.max(tx.refundedAmount, 0), Math.max(tx.amount, 0)),
    linkedRefundIds: tx.linkedRefundIds.slice(0, 20),
    refundOfTransactionId: tx.refundOfTransactionId.slice(0, 128),
    transactionDateMillis: Math.max(tx.transactionDateMillis, 1),
    memberUids: Array.from(new Set(tx.memberUids)).slice(0, 20),
  };
  return payload;
}

export function categoryBudgetPayload(budget: CategoryBudget): FirestoreData {
  return {
    userId: budget.userId,
    householdId: budget.householdId.slice(0, 128),
    category: clean(normalizeCategory(budget.category), 60, "Unknown"),
    monthlyLimit: Math.max(budget.monthlyLimit, 0.01),
    alertThresholdPercent: Math.min(Math.max(Math.round(budget.alertThresholdPercent), 1), 100),
    memberUids: Array.from(new Set(budget.memberUids)).slice(0, 20),
  };
}

export function accountPayload(account: FinancialAccount): FirestoreData {
  const name = clean(account.name, 100, "Account");
  const fallbackBank =
    account.accountType === "CASH"
      ? "Cash"
      : account.accountType === "WALLET"
        ? "Wallet"
        : account.accountType === "CREDIT_CARD"
          ? "Credit Card"
          : "Bank";
  return {
    userId: account.userId,
    name,
    bankName: clean(account.bankName, 100, fallbackBank),
    accountType: ["BANK", "DEBIT_CARD", "CREDIT_CARD", "WALLET", "CASH", "UPI"].includes(
      account.accountType,
    )
      ? account.accountType
      : "BANK",
    lastFourDigits: account.lastFourDigits.slice(0, 10),
    balance: account.balance,
    creditLimit: Math.max(account.creditLimit, 0),
    linkedBankAccountId: account.linkedBankAccountId.slice(0, 128),
    linkedBankAccountName: account.linkedBankAccountName.slice(0, 100),
    monthlySpendLimit: Math.max(account.monthlySpendLimit, 0),
    billingCycleDay: Math.min(Math.max(Math.round(account.billingCycleDay), 1), 31),
    spendLimitPeriod: ["MONTHLY", "WEEKLY", "QUARTERLY", "YEARLY", "CUSTOM"].includes(
      account.spendLimitPeriod,
    )
      ? account.spendLimitPeriod
      : "MONTHLY",
    spendLimitStartMillis: Math.max(account.spendLimitStartMillis, 0),
    spendLimitEndMillis: Math.max(account.spendLimitEndMillis, 0),
    alertThresholdPercent: Math.min(Math.max(Math.round(account.alertThresholdPercent), 1), 100),
    isHidden: account.isHidden,
    isSharedVisible: account.isSharedVisible,
    lastBalanceSmsSender: (account.lastBalanceSmsSender ?? "").slice(0, 100),
    lastBalanceSmsBody: (account.lastBalanceSmsBody ?? "").slice(0, 2000),
    lastBalanceSmsReceivedAtMillis: Math.max(account.lastBalanceSmsReceivedAtMillis ?? 0, 0),
    recentBalanceSmsEntries: (account.recentBalanceSmsEntries ?? [])
      .map((entry) => entry.trim().slice(0, 2300))
      .filter(Boolean)
      .slice(0, 3),
  };
}

export function userProfilePayload(profile: UserProfile): FirestoreData {
  return {
    uid: profile.uid,
    email: profile.email.slice(0, 200),
    displayName: clean(profile.displayName, 100, "Family Member"),
    photoUrl: profile.photoUrl.slice(0, 500),
    activeHouseholdId: profile.activeHouseholdId.slice(0, 128),
    personalMonthlyBudget: Math.max(profile.personalMonthlyBudget, 0),
    currencySymbol: clean(profile.currencySymbol, 10, "₹"),
  };
}

export function householdPayload(household: Household): FirestoreData {
  return {
    name: clean(household.name, 100, "Our Family Budget"),
    ownerUid: household.ownerUid,
    joinCode: household.joinCode.slice(0, 12),
    memberUids: Array.from(new Set(household.memberUids)).slice(0, 20),
    memberNames: household.memberNames,
    memberEmails: household.memberEmails,
    invitedEmails: household.invitedEmails.slice(0, 20),
    monthlyBudgetLimit: Math.max(household.monthlyBudgetLimit, 0),
    currencySymbol: clean(household.currencySymbol, 10, "₹"),
  };
}

export function householdCodeIndexPayload(index: HouseholdCodeIndex): FirestoreData {
  return {
    joinCode: index.joinCode.slice(0, 12),
    householdId: index.householdId,
    householdName: clean(index.householdName, 100, "Family Budget"),
    ownerUid: index.ownerUid,
  };
}
