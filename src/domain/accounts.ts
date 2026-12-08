import type { ExpenseTransaction, FinancialAccount } from "@/domain/models";
import { isIncomeCategory } from "@/domain/categories";

// ---------------------------------------------------------------------------
// Account types and sections
// ---------------------------------------------------------------------------

export const ACCOUNT_SECTION_TITLES = {
  WALLET: "Wallets & Cash",
  BANK: "Bank Accounts",
  DEBIT_CARD: "Debit Cards (Linked to Bank)",
  CREDIT_CARD: "Credit Cards",
} as const;

export type AccountSectionType = keyof typeof ACCOUNT_SECTION_TITLES;

export const ACCOUNT_SECTION_ORDER: AccountSectionType[] = [
  "WALLET",
  "BANK",
  "DEBIT_CARD",
  "CREDIT_CARD",
];

export function normalizeAccountType(raw: string): string {
  const upper = raw.trim().toUpperCase();
  switch (upper) {
    case "BANK":
    case "UPI":
      return "BANK";
    case "DEBIT_CARD":
    case "CREDIT_CARD":
    case "WALLET":
    case "CASH":
      return upper;
    default:
      return "BANK";
  }
}

export function accountSectionType(account: FinancialAccount): AccountSectionType {
  const normalized = account.accountType.trim().toUpperCase();
  if (normalized === "DEBIT_CARD") return "DEBIT_CARD";
  if (normalized === "CREDIT_CARD") return "CREDIT_CARD";
  if (normalized === "WALLET" || normalized === "CASH") return "WALLET";
  if (normalized === "BANK" || normalized === "UPI") return "BANK";
  if (account.creditLimit > 0) return "CREDIT_CARD";
  if (account.linkedBankAccountId || account.linkedBankAccountName) return "DEBIT_CARD";
  return "BANK";
}

export const ACCOUNT_LIMIT_PERIODS = {
  MONTHLY: "Monthly",
  WEEKLY: "Weekly",
  QUARTERLY: "Quarterly",
  YEARLY: "Yearly",
  CUSTOM: "Custom",
} as const;

export type AccountLimitPeriod = keyof typeof ACCOUNT_LIMIT_PERIODS;

export function accountLimitPeriodFromRaw(raw: string | null | undefined): AccountLimitPeriod {
  const match = Object.keys(ACCOUNT_LIMIT_PERIODS).find(
    (key) => key.toLowerCase() === (raw ?? "").trim().toLowerCase(),
  );
  return (match as AccountLimitPeriod | undefined) ?? "MONTHLY";
}

// ---------------------------------------------------------------------------
// Billing cycle math (ported 1:1 from AccountLimitPeriodUtils)
// ---------------------------------------------------------------------------

function monthCycleStartMillis(year: number, month: number, targetDay: number): number {
  const maxDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(targetDay, maxDay), 0, 0, 0, 0).getTime();
}

/** Inclusive (start, end) bounds of the monthly billing cycle containing `referenceMillis`. */
export function computeBillingCycleBoundsMillis(
  billingCycleDay: number,
  referenceMillis = Date.now(),
): [number, number] {
  const targetDay = Math.min(Math.max(billingCycleDay, 1), 31);
  const ref = new Date(referenceMillis);
  const refYear = ref.getFullYear();
  const refMonth = ref.getMonth();
  const refDay = ref.getDate();
  const currentMonthMaxDay = new Date(refYear, refMonth + 1, 0).getDate();
  const effectiveCurrentDay = Math.min(targetDay, currentMonthMaxDay);

  if (refDay >= effectiveCurrentDay) {
    const start = monthCycleStartMillis(refYear, refMonth, targetDay);
    const next = new Date(refYear, refMonth + 1, 1);
    const nextStart = monthCycleStartMillis(next.getFullYear(), next.getMonth(), targetDay);
    return [start, nextStart - 1];
  }

  const prev = new Date(refYear, refMonth - 1, 1);
  const start = monthCycleStartMillis(prev.getFullYear(), prev.getMonth(), targetDay);
  const currentStart = monthCycleStartMillis(refYear, refMonth, targetDay);
  return [start, currentStart - 1];
}

export function computeBillingCycleStartYearMonth(
  billingCycleDay: number,
  referenceMillis = Date.now(),
): [number, number] {
  const targetDay = Math.min(Math.max(billingCycleDay, 1), 31);
  const ref = new Date(referenceMillis);
  const refYear = ref.getFullYear();
  const refMonth = ref.getMonth();
  const refDay = ref.getDate();
  const currentMonthMaxDay = new Date(refYear, refMonth + 1, 0).getDate();
  const effectiveCurrentDay = Math.min(targetDay, currentMonthMaxDay);
  if (refDay >= effectiveCurrentDay) return [refYear, refMonth];
  const prev = new Date(refYear, refMonth - 1, 1);
  return [prev.getFullYear(), prev.getMonth()];
}

/** Billing cycle bounds for an offset from the active cycle (0 = current, -1 = previous). */
export function computeBillingCycleBoundsForOffset(
  billingCycleDay: number,
  cycleOffset: number,
  referenceMillis = Date.now(),
): [number, number] {
  if (cycleOffset === 0) return computeBillingCycleBoundsMillis(billingCycleDay, referenceMillis);
  const targetDay = Math.min(Math.max(billingCycleDay, 1), 31);
  const [anchorYear, anchorMonth] = computeBillingCycleStartYearMonth(targetDay, referenceMillis);

  const startDate = new Date(anchorYear, anchorMonth + cycleOffset, 1);
  const nextDate = new Date(anchorYear, anchorMonth + cycleOffset + 1, 1);
  const start = monthCycleStartMillis(startDate.getFullYear(), startDate.getMonth(), targetDay);
  const nextStart = monthCycleStartMillis(nextDate.getFullYear(), nextDate.getMonth(), targetDay);
  return [start, nextStart - 1];
}

const SHORT_DAY_MONTH = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });
const SHORT_DAY_MONTH_YEAR = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export function formatBillingCycleRange(
  billingCycleDay: number,
  cycleOffset = 0,
  referenceMillis = Date.now(),
  includeYear = false,
): string {
  const [start, end] = computeBillingCycleBoundsForOffset(
    billingCycleDay,
    cycleOffset,
    referenceMillis,
  );
  const formatter = includeYear ? SHORT_DAY_MONTH_YEAR : SHORT_DAY_MONTH;
  return `${formatter.format(start)} – ${formatter.format(end)}`;
}

export function formatBillingCycleShortStart(
  billingCycleDay: number,
  cycleOffset = 0,
  referenceMillis = Date.now(),
): string {
  const [start] = computeBillingCycleBoundsForOffset(
    billingCycleDay,
    cycleOffset,
    referenceMillis,
  );
  return SHORT_DAY_MONTH.format(start);
}

/** Bounds used for an account's spend limits: cards (or custom cycle days) use their billing cycle. */
export function computeAccountBoundsMillis(
  account: FinancialAccount,
  referenceMillis = Date.now(),
): [number, number] {
  const isCreditCard = accountSectionType(account) === "CREDIT_CARD";
  const cycleDay = Math.min(Math.max(account.billingCycleDay, 1), 31);
  if (isCreditCard || cycleDay > 1) {
    return computeBillingCycleBoundsMillis(cycleDay, referenceMillis);
  }
  return computeBillingCycleBoundsMillis(1, referenceMillis);
}

export function formatLimitPeriodLabel(
  account: FinancialAccount,
  referenceMillis = Date.now(),
): string {
  const cycleDay = Math.min(Math.max(account.billingCycleDay, 1), 31);
  const [start, end] = computeAccountBoundsMillis(account, referenceMillis);
  const label = `${SHORT_DAY_MONTH.format(start)} – ${SHORT_DAY_MONTH.format(end)}`;
  if (accountSectionType(account) === "CREDIT_CARD" || cycleDay > 1) {
    return `Cycle Day ${cycleDay} (${label})`;
  }
  return `Cycle (${label})`;
}

// ---------------------------------------------------------------------------
// Per-account period summaries
// ---------------------------------------------------------------------------

function isIncomeTx(tx: ExpenseTransaction): boolean {
  return tx.type === "INCOME" || isIncomeCategory(tx.category);
}

export interface AccountPeriodSummary {
  spent: number;
  received: number;
  net: number;
  count: number;
  excludedCount: number;
}

/** Aggregates the transactions that belong to one account (matched by name). */
export function computeAccountPeriodSummary(
  transactions: ExpenseTransaction[],
  accountName: string,
): AccountPeriodSummary {
  let spent = 0;
  let received = 0;
  let count = 0;
  let excludedCount = 0;
  for (const tx of transactions) {
    if (tx.accountName !== accountName) continue;
    count += 1;
    if (isIncomeTx(tx)) {
      received += Math.max(tx.amount, 0);
    } else if (tx.isExcludedFromExpense) {
      excludedCount += 1;
    } else {
      spent += Math.max(tx.amount - Math.max(tx.refundedAmount, 0), 0);
    }
  }
  return { spent, received, net: received - spent, count, excludedCount };
}

export interface SpendLimitProgress {
  spent: number;
  limit: number;
  percent: number;
  startMillis: number;
  endMillis: number;
}

/** Spend against an account's monthly limit within its current billing cycle. */
export function computeSpendLimitProgress(
  account: FinancialAccount,
  transactions: ExpenseTransaction[],
  referenceMillis = Date.now(),
): SpendLimitProgress {
  const [startMillis, endMillis] = computeAccountBoundsMillis(account, referenceMillis);
  let spent = 0;
  for (const tx of transactions) {
    if (tx.accountName !== account.name) continue;
    if (tx.transactionDateMillis < startMillis || tx.transactionDateMillis > endMillis) continue;
    if (isIncomeTx(tx) || tx.isExcludedFromExpense) continue;
    spent += Math.max(tx.amount - Math.max(tx.refundedAmount, 0), 0);
  }
  const limit = Math.max(account.monthlySpendLimit, 0);
  return {
    spent,
    limit,
    percent: limit > 0 ? (spent / limit) * 100 : 0,
    startMillis,
    endMillis,
  };
}

/** Net balance across wallets and banks (credit cards are liabilities, linked debit cards are skipped). */
export function computeTotalBalance(accounts: FinancialAccount[]): number {
  const visibleBankIds = new Set(
    accounts
      .filter((account) => accountSectionType(account) === "BANK")
      .map((account) => account.id),
  );
  return accounts
    .filter((account) => {
      const section = accountSectionType(account);
      if (section === "WALLET" || section === "BANK") return true;
      if (section === "DEBIT_CARD") {
        return !account.linkedBankAccountId || !visibleBankIds.has(account.linkedBankAccountId);
      }
      return false;
    })
    .reduce((total, account) => total + account.balance, 0);
}
