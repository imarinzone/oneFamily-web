import {
  categoryAccentColor,
  categoryIconName,
  isIncomeCategory,
  normalizeCategory,
} from "@/domain/categories";
import type { ExpenseTransaction } from "@/domain/models";

export function isIncomeTransaction(tx: ExpenseTransaction): boolean {
  return tx.type === "INCOME" || isIncomeCategory(tx.category);
}

/** Expense amount that counts towards spending totals (0 for income/excluded rows). */
export function countedExpense(tx: ExpenseTransaction): number {
  if (isIncomeTransaction(tx) || tx.isExcludedFromExpense) return 0;
  return Math.max(tx.amount - Math.max(tx.refundedAmount, 0), 0);
}

export interface MonthlySummary {
  expenseTotal: number;
  incomeTotal: number;
  net: number;
  excludedTotal: number;
  expenseCount: number;
  incomeCount: number;
}

export function computeMonthlySummary(transactions: ExpenseTransaction[]): MonthlySummary {
  let expenseTotal = 0;
  let incomeTotal = 0;
  let excludedTotal = 0;
  let expenseCount = 0;
  let incomeCount = 0;

  for (const tx of transactions) {
    if (isIncomeTransaction(tx)) {
      incomeTotal += Math.max(tx.amount, 0);
      incomeCount += 1;
    } else if (tx.isExcludedFromExpense) {
      excludedTotal += Math.max(tx.amount, 0);
    } else {
      expenseTotal += countedExpense(tx);
      expenseCount += 1;
    }
  }

  return {
    expenseTotal,
    incomeTotal,
    net: incomeTotal - expenseTotal,
    excludedTotal,
    expenseCount,
    incomeCount,
  };
}

export interface CategoryBreakdownRow {
  category: string;
  total: number;
  count: number;
  share: number;
  color: string;
  icon: string;
}

/** Expense-only totals per category, largest first. */
export function computeCategoryBreakdown(
  transactions: ExpenseTransaction[],
): CategoryBreakdownRow[] {
  const totals = new Map<string, { total: number; count: number }>();
  for (const tx of transactions) {
    if (isIncomeTransaction(tx) || tx.isExcludedFromExpense) continue;
    const amount = countedExpense(tx);
    if (amount <= 0) continue;
    // Group case-insensitively (and by canonical alias) so "Investments" and
    // "investments" share one row instead of producing duplicate keys.
    const category = normalizeCategory(tx.category);
    const current = totals.get(category) ?? { total: 0, count: 0 };
    current.total += amount;
    current.count += 1;
    totals.set(category, current);
  }
  const grandTotal = Array.from(totals.values()).reduce((sum, row) => sum + row.total, 0);
  return Array.from(totals.entries())
    .map(([category, row]) => ({
      category,
      total: row.total,
      count: row.count,
      share: grandTotal > 0 ? row.total / grandTotal : 0,
      color: categoryAccentColor(category),
      icon: categoryIconName(category),
    }))
    .sort((a, b) => b.total - a.total);
}

const MERCHANT_NOISE = new Set([
  "payment",
  "paid",
  "upi",
  "to",
  "from",
  "txn",
  "transaction",
  "the",
  "via",
  "bank",
  "card",
  "online",
]);

/** Heuristic merchant key: first meaningful word of the title. */
export function merchantKey(title: string): string {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9&.\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const meaningful = words.find((word) => !MERCHANT_NOISE.has(word) && !/^\d+$/.test(word));
  return meaningful ?? (words[0] ?? "unknown");
}

export interface MerchantBreakdownRow {
  merchant: string;
  displayName: string;
  total: number;
  count: number;
  transactions: ExpenseTransaction[];
}

export function computeMerchantBreakdown(
  transactions: ExpenseTransaction[],
): MerchantBreakdownRow[] {
  const rows = new Map<string, MerchantBreakdownRow>();
  for (const tx of transactions) {
    if (isIncomeTransaction(tx) || tx.isExcludedFromExpense) continue;
    const key = merchantKey(tx.title);
    const current = rows.get(key) ?? {
      merchant: key,
      displayName: tx.title.trim() || key,
      total: 0,
      count: 0,
      transactions: [],
    };
    current.total += countedExpense(tx);
    current.count += 1;
    current.transactions.push(tx);
    rows.set(key, current);
  }
  return Array.from(rows.values()).sort((a, b) => b.total - a.total);
}

export const TRANSACTION_SORT_OPTIONS = {
  DATE_DESC: "Newest first",
  DATE_ASC: "Oldest first",
  AMOUNT_DESC: "Highest amount",
  AMOUNT_ASC: "Lowest amount",
  CATEGORY: "Category A-Z",
} as const;
export type TransactionSortOption = keyof typeof TRANSACTION_SORT_OPTIONS;

export function sortTransactions(
  transactions: ExpenseTransaction[],
  sort: TransactionSortOption,
): ExpenseTransaction[] {
  const rows = [...transactions];
  switch (sort) {
    case "DATE_ASC":
      return rows.sort((a, b) => a.transactionDateMillis - b.transactionDateMillis);
    case "AMOUNT_DESC":
      return rows.sort((a, b) => b.amount - a.amount);
    case "AMOUNT_ASC":
      return rows.sort((a, b) => a.amount - b.amount);
    case "CATEGORY":
      return rows.sort((a, b) => a.category.localeCompare(b.category) || b.transactionDateMillis - a.transactionDateMillis);
    case "DATE_DESC":
    default:
      return rows.sort((a, b) => b.transactionDateMillis - a.transactionDateMillis);
  }
}

export function matchesSearch(tx: ExpenseTransaction, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;
  const haystack = [tx.title, tx.category, tx.accountName, tx.notes, tx.userName, ...tx.tags]
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

export interface DayGroup {
  dayStartMillis: number;
  transactions: ExpenseTransaction[];
  expenseTotal: number;
  incomeTotal: number;
}

/** Groups transactions by calendar day (newest day first). */
export function groupTransactionsByDay(transactions: ExpenseTransaction[]): DayGroup[] {
  const groups = new Map<number, ExpenseTransaction[]>();
  for (const tx of transactions) {
    const date = new Date(tx.transactionDateMillis);
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const list = groups.get(dayStart) ?? [];
    list.push(tx);
    groups.set(dayStart, list);
  }
  return Array.from(groups.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([dayStartMillis, rows]) => {
      const sorted = rows.sort((a, b) => b.transactionDateMillis - a.transactionDateMillis);
      let expenseTotal = 0;
      let incomeTotal = 0;
      for (const tx of sorted) {
        if (isIncomeTransaction(tx)) incomeTotal += tx.amount;
        else if (!tx.isExcludedFromExpense) expenseTotal += countedExpense(tx);
      }
      return { dayStartMillis, transactions: sorted, expenseTotal, incomeTotal };
    });
}
