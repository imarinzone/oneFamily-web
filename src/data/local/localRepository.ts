import {
  db,
  type LocalAccountRecord,
  type LocalBudgetRecord,
  type LocalHouseholdRecord,
  type LocalLearnedRuleRecord,
  type LocalTransactionRecord,
} from "@/data/db";
import type { CategoryBudget, ExpenseTransaction, Household } from "@/domain/models";
import type { LearnedMerchantRule } from "@/domain/rules";
import { DEFAULT_APP_SETTINGS, type AppSettings } from "@/domain/settings";
import { computeDateRangeBounds, type YearMonthPeriod } from "@/domain/periods";

// ---------------------------------------------------------------------------
// Defaults / provisioning
// ---------------------------------------------------------------------------

export function createDefaultCashAccount(localUserId: string): LocalAccountRecord {
  return {
    id: crypto.randomUUID(),
    localUserId,
    userId: localUserId,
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
    createdAtMillis: Date.now(),
    updatedAtMillis: Date.now(),
  };
}

export async function ensureDefaultData(localUserId: string, displayName: string): Promise<void> {
  const existingSettings = await db.settings.get(localUserId);
  if (!existingSettings) {
    await db.settings.put({ localUserId, settings: DEFAULT_APP_SETTINGS });
  }

  const accountCount = await db.accounts.where("localUserId").equals(localUserId).count();
  if (accountCount === 0) {
    await db.accounts.add(createDefaultCashAccount(localUserId));
  }

  const householdCount = await db.households.where("localUserId").equals(localUserId).count();
  if (householdCount === 0) {
    const now = Date.now();
    const household: LocalHouseholdRecord = {
      id: crypto.randomUUID(),
      localUserId,
      name: `${displayName}'s Household`,
      ownerUid: localUserId,
      joinCode: "",
      memberUids: [localUserId],
      memberNames: { [localUserId]: displayName },
      memberEmails: {},
      invitedEmails: [],
      monthlyBudgetLimit: 0,
      currencySymbol: "₹",
      createdAtMillis: now,
      updatedAtMillis: now,
    };
    await db.households.add(household);
  }
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function getSettings(localUserId: string): Promise<AppSettings> {
  const record = await db.settings.get(localUserId);
  return record?.settings ?? DEFAULT_APP_SETTINGS;
}

export async function updateSettings(
  localUserId: string,
  patch: Partial<AppSettings>,
): Promise<AppSettings> {
  const current = await getSettings(localUserId);
  const next: AppSettings = { ...current, ...patch };
  await db.settings.put({ localUserId, settings: next });
  return next;
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

export async function listAccounts(localUserId: string): Promise<LocalAccountRecord[]> {
  return db.accounts.where("localUserId").equals(localUserId).toArray();
}

export async function saveAccount(account: LocalAccountRecord): Promise<void> {
  await db.accounts.put({ ...account, updatedAtMillis: Date.now() });
}

export async function deleteAccount(localUserId: string, accountId: string): Promise<void> {
  const account = await db.accounts.get(accountId);
  if (account?.localUserId === localUserId) await db.accounts.delete(accountId);
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export async function listTransactions(localUserId: string): Promise<LocalTransactionRecord[]> {
  const rows = await db.transactions.where("localUserId").equals(localUserId).toArray();
  return rows.sort((a, b) => b.transactionDateMillis - a.transactionDateMillis);
}

export async function listTransactionsForMonth(
  localUserId: string,
  period: YearMonthPeriod,
): Promise<LocalTransactionRecord[]> {
  const bounds = computeDateRangeBounds("MONTH", period);
  if (!bounds) return [];
  const rows = await db.transactions
    .where("localUserId")
    .equals(localUserId)
    .filter(
      (tx) => tx.transactionDateMillis >= bounds[0] && tx.transactionDateMillis <= bounds[1],
    )
    .toArray();
  return rows.sort((a, b) => b.transactionDateMillis - a.transactionDateMillis);
}

export async function saveTransaction(transaction: LocalTransactionRecord): Promise<void> {
  await db.transactions.put({ ...transaction, updatedAtMillis: Date.now() });
}

export async function deleteTransaction(localUserId: string, transactionId: string): Promise<void> {
  const transaction = await db.transactions.get(transactionId);
  if (transaction?.localUserId === localUserId) await db.transactions.delete(transactionId);
}

export function createEmptyTransaction(
  localUserId: string,
  userName: string,
  overrides: Partial<ExpenseTransaction> = {},
): LocalTransactionRecord {
  return {
    id: crypto.randomUUID(),
    localUserId,
    userId: localUserId,
    userName,
    householdId: "",
    title: "",
    amount: 0,
    type: "EXPENSE",
    category: "Unknown",
    accountName: "Cash Wallet",
    paymentMode: "UPI",
    tags: [],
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
    transactionDateMillis: Date.now(),
    memberUids: [],
    createdAtMillis: Date.now(),
    updatedAtMillis: Date.now(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Budgets
// ---------------------------------------------------------------------------

export async function listBudgets(localUserId: string): Promise<LocalBudgetRecord[]> {
  return db.budgets.where("localUserId").equals(localUserId).toArray();
}

export async function saveBudget(budget: LocalBudgetRecord): Promise<void> {
  await db.budgets.put({ ...budget, updatedAtMillis: Date.now() });
}

export async function deleteBudget(localUserId: string, budgetId: string): Promise<void> {
  const budget = await db.budgets.get(budgetId);
  if (budget?.localUserId === localUserId) await db.budgets.delete(budgetId);
}

export function createEmptyBudget(
  localUserId: string,
  householdId: string,
  overrides: Partial<CategoryBudget> = {},
): LocalBudgetRecord {
  return {
    id: crypto.randomUUID(),
    localUserId,
    userId: localUserId,
    householdId,
    category: "Groceries",
    monthlyLimit: 0,
    alertThresholdPercent: 80,
    memberUids: [],
    createdAtMillis: Date.now(),
    updatedAtMillis: Date.now(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Household
// ---------------------------------------------------------------------------

export async function getHousehold(localUserId: string): Promise<LocalHouseholdRecord | null> {
  const rows = await db.households.where("localUserId").equals(localUserId).toArray();
  return rows[0] ?? null;
}

export async function saveHousehold(household: LocalHouseholdRecord): Promise<void> {
  await db.households.put({ ...household, updatedAtMillis: Date.now() });
}

export async function deleteHouseholdForUser(localUserId: string): Promise<void> {
  await db.households.where("localUserId").equals(localUserId).delete();
}

export function createEmptyHousehold(
  localUserId: string,
  displayName: string,
  overrides: Partial<Household> = {},
): LocalHouseholdRecord {
  return {
    id: crypto.randomUUID(),
    localUserId,
    name: `${displayName}'s Household`,
    ownerUid: localUserId,
    joinCode: "",
    memberUids: [localUserId],
    memberNames: { [localUserId]: displayName },
    memberEmails: {},
    invitedEmails: [],
    monthlyBudgetLimit: 0,
    currencySymbol: "₹",
    createdAtMillis: Date.now(),
    updatedAtMillis: Date.now(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Learned rules
// ---------------------------------------------------------------------------

export async function listLearnedRules(localUserId: string): Promise<LocalLearnedRuleRecord[]> {
  return db.learnedRules.where("localUserId").equals(localUserId).toArray();
}

export async function saveLearnedRule(rule: LocalLearnedRuleRecord): Promise<void> {
  await db.learnedRules.put({ ...rule, updatedAtMillis: Date.now() });
}

export async function deleteLearnedRule(localUserId: string, ruleId: string): Promise<void> {
  const rule = await db.learnedRules.get(ruleId);
  if (rule?.localUserId === localUserId) await db.learnedRules.delete(ruleId);
}

export function createLearnedRule(
  localUserId: string,
  overrides: Partial<LearnedMerchantRule> = {},
): LocalLearnedRuleRecord {
  return {
    id: crypto.randomUUID(),
    localUserId,
    merchantKey: "",
    matchTokens: [],
    displayName: "",
    sampleTitle: "",
    learnedCategory: "",
    autoExclude: false,
    explicitExcludeOverride: false,
    isEnabled: true,
    isUserCreated: false,
    hitCount: 0,
    updatedAtMillis: Date.now(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Deletion
// ---------------------------------------------------------------------------

export async function clearLocalUserData(localUserId: string): Promise<void> {
  await db.transaction(
    "rw",
    [db.transactions, db.accounts, db.budgets, db.households, db.learnedRules, db.settings],
    async () => {
      await db.transactions.where("localUserId").equals(localUserId).delete();
      await db.accounts.where("localUserId").equals(localUserId).delete();
      await db.budgets.where("localUserId").equals(localUserId).delete();
      await db.households.where("localUserId").equals(localUserId).delete();
      await db.learnedRules.where("localUserId").equals(localUserId).delete();
      await db.settings.delete(localUserId);
    },
  );
}
