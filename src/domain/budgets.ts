import { categoryAccentColor } from "@/domain/categories";
import { countedExpense, isIncomeTransaction } from "@/domain/ledger";
import { compareYearMonth, yearMonthFromMillis, type YearMonthPeriod } from "@/domain/periods";
import type { CategoryBudget, ExpenseTransaction } from "@/domain/models";

export function transactionsInPeriod(
  transactions: ExpenseTransaction[],
  period: YearMonthPeriod,
): ExpenseTransaction[] {
  return transactions.filter(
    (tx) => compareYearMonth(yearMonthFromMillis(tx.transactionDateMillis), period) === 0,
  );
}

export interface CategoryBudgetProgress {
  budgetId: string;
  category: string;
  spent: number;
  limit: number;
  alertThresholdPercent: number;
  percent: number;
  isOverBudget: boolean;
  isNearAlert: boolean;
  color: string;
}

/** Spent-vs-limit for each configured category budget in a month. */
export function computeCategoryBudgetProgress(
  budgets: CategoryBudget[],
  transactions: ExpenseTransaction[],
  period: YearMonthPeriod,
): CategoryBudgetProgress[] {
  const spentByCategory = new Map<string, number>();
  for (const tx of transactionsInPeriod(transactions, period)) {
    if (isIncomeTransaction(tx) || tx.isExcludedFromExpense) continue;
    spentByCategory.set(
      tx.category,
      (spentByCategory.get(tx.category) ?? 0) + countedExpense(tx),
    );
  }

  return budgets
    .map((budget) => {
      const spent = spentByCategory.get(budget.category) ?? 0;
      const limit = Math.max(budget.monthlyLimit, 0);
      const percent = limit > 0 ? (spent / limit) * 100 : 0;
      return {
        budgetId: budget.id,
        category: budget.category,
        spent,
        limit,
        alertThresholdPercent: budget.alertThresholdPercent,
        percent,
        isOverBudget: limit > 0 && spent >= limit,
        isNearAlert:
          limit > 0 && percent >= budget.alertThresholdPercent && spent < limit,
        color: categoryAccentColor(budget.category),
      };
    })
    .sort((a, b) => b.percent - a.percent);
}

/** Remaining amount across all budgets, ignoring categories without a limit. */
export function totalBudgetRemaining(rows: CategoryBudgetProgress[]): number {
  return rows
    .filter((row) => row.limit > 0)
    .reduce((sum, row) => sum + Math.max(row.limit - row.spent, 0), 0);
}
