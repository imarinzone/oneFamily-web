import { familyMemberAccentColor } from "@/domain/family";
import { computeMonthlySummary } from "@/domain/ledger";
import {
  compareYearMonth,
  formatYearMonthShort,
  shiftYearMonth,
  yearMonthFromMillis,
  type YearMonthPeriod,
} from "@/domain/periods";
import type { ExpenseTransaction } from "@/domain/models";

export interface MonthlySpendBar {
  period: YearMonthPeriod;
  label: string;
  expenseTotal: number;
  incomeTotal: number;
  isSelected: boolean;
}

/** Expense/income totals for the selected month and the months before it. */
export function computeMonthlySpendBars(
  transactions: ExpenseTransaction[],
  selectedPeriod: YearMonthPeriod,
  monthCount = 6,
): MonthlySpendBar[] {
  const bars: MonthlySpendBar[] = [];
  for (let offset = -(monthCount - 1); offset <= 0; offset += 1) {
    const period = shiftYearMonth(selectedPeriod, offset);
    const inMonth = transactions.filter(
      (tx) => compareYearMonth(yearMonthFromMillis(tx.transactionDateMillis), period) === 0,
    );
    const summary = computeMonthlySummary(inMonth);
    bars.push({
      period,
      label: formatYearMonthShort(period),
      expenseTotal: summary.expenseTotal,
      incomeTotal: summary.incomeTotal,
      isSelected: offset === 0,
    });
  }
  return bars;
}

export interface AccountBreakdownRow {
  accountName: string;
  total: number;
  count: number;
  share: number;
}

/** Expense totals per account for the given transactions. */
export function computeAccountBreakdown(
  transactions: ExpenseTransaction[],
): AccountBreakdownRow[] {
  const totals = new Map<string, { total: number; count: number }>();
  for (const tx of transactions) {
    if (tx.type === "INCOME" || tx.isExcludedFromExpense) continue;
    const amount = Math.max(tx.amount - Math.max(tx.refundedAmount, 0), 0);
    if (amount <= 0) continue;
    const current = totals.get(tx.accountName) ?? { total: 0, count: 0 };
    current.total += amount;
    current.count += 1;
    totals.set(tx.accountName, current);
  }
  const grandTotal = Array.from(totals.values()).reduce((sum, row) => sum + row.total, 0);
  return Array.from(totals.entries())
    .map(([accountName, row]) => ({
      accountName,
      total: row.total,
      count: row.count,
      share: grandTotal > 0 ? row.total / grandTotal : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export interface MemberBreakdownRow {
  memberKey: string;
  displayName: string;
  total: number;
  count: number;
  share: number;
  color: string;
}

/** Expense totals per family member (by transaction author). */
export function computeMemberBreakdown(
  transactions: ExpenseTransaction[],
  currentUserName: string,
): MemberBreakdownRow[] {
  const totals = new Map<string, { total: number; count: number }>();
  for (const tx of transactions) {
    if (tx.type === "INCOME" || tx.isExcludedFromExpense) continue;
    const amount = Math.max(tx.amount - Math.max(tx.refundedAmount, 0), 0);
    if (amount <= 0) continue;
    const key = tx.userName.trim() || "Family Member";
    const current = totals.get(key) ?? { total: 0, count: 0 };
    current.total += amount;
    current.count += 1;
    totals.set(key, current);
  }
  const grandTotal = Array.from(totals.values()).reduce((sum, row) => sum + row.total, 0);
  const otherKeys = Array.from(totals.keys()).filter(
    (key) => key.toLowerCase() !== currentUserName.toLowerCase(),
  );
  return Array.from(totals.entries())
    .map(([memberKey, row]) => ({
      memberKey,
      displayName: memberKey,
      total: row.total,
      count: row.count,
      share: grandTotal > 0 ? row.total / grandTotal : 0,
      color: familyMemberAccentColor(memberKey, memberKey === currentUserName, otherKeys),
    }))
    .sort((a, b) => b.total - a.total);
}
