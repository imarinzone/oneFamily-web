import { useMemo } from "react";
import { computeCategoryBudgetProgress } from "@/domain/budgets";
import type { CategoryBudget, ExpenseTransaction } from "@/domain/models";
import { formatCurrency } from "@/domain/money";
import type { YearMonthPeriod } from "@/domain/periods";
import { Icon } from "@/ui/components/Icon";
import { LiquidTankOverlay } from "@/ui/components/LiquidTankOverlay";
import { cn } from "@/ui/cn";

interface BudgetsSectionProps {
  budgets: CategoryBudget[];
  transactions: ExpenseTransaction[];
  currencySymbol: string;
  overallLimit: number;
  period: YearMonthPeriod;
  onManage: () => void;
}

export function BudgetsSection({
  budgets,
  transactions,
  currencySymbol,
  overallLimit,
  period,
  onManage,
}: BudgetsSectionProps) {
  const rows = useMemo(
    () => computeCategoryBudgetProgress(budgets, transactions, period),
    [budgets, transactions, period],
  );
  const spent = useMemo(
    () =>
      rows.reduce((sum, row) => sum + row.spent, 0),
    [rows],
  );
  const overallPercent = overallLimit > 0 ? (spent / overallLimit) * 100 : 0;

  return (
    <section aria-label="Budgets" className="space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-bold">Budgets</h2>
        <button
          type="button"
          onClick={onManage}
          className="flex items-center gap-0.5 text-sm font-semibold text-primary hover:underline"
        >
          Manage
          <Icon name="chevron_right" size={18} />
        </button>
      </div>

      <div className="space-y-3 rounded-3xl border border-outline-variant/40 bg-surface-low p-4">
        {overallLimit > 0 ? (
          <div className="relative overflow-hidden rounded-2xl bg-surface-container/60 p-3">
            <LiquidTankOverlay
              fillFraction={overallPercent / 100}
              isOverLimit={overallPercent >= 100}
              isNearAlert={overallPercent >= 80}
            />
            <div className="relative space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">Overall budget</span>
                <span className="font-mono text-xs text-on-surface-variant">
                  {formatCurrency(spent, currencySymbol)} / {formatCurrency(overallLimit, currencySymbol)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-high">
                <div
                  className={cn(
                    "h-full rounded-full",
                    overallPercent >= 100
                      ? "bg-danger"
                      : overallPercent >= 80
                        ? "bg-warning"
                        : "bg-primary",
                  )}
                  style={{ width: `${Math.min(overallPercent, 100)}%` }}
                />
              </div>
            </div>
          </div>
        ) : null}

        {rows.length === 0 && overallLimit === 0 ? (
          <p className="text-sm text-on-surface-variant">
            No budgets yet. Add an overall or category budget to track your spending.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {rows.slice(0, 5).map((row) => (
              <li key={row.budgetId} className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                  />
                  <span className="flex-1 truncate font-medium">{row.category}</span>
                  <span className="font-mono text-[11px] text-on-surface-variant">
                    {formatCurrency(row.spent, currencySymbol)} /{" "}
                    {formatCurrency(row.limit, currencySymbol)}
                  </span>
                  <span
                    className={cn(
                      "w-9 text-right text-[11px] font-bold",
                      row.isOverBudget
                        ? "text-danger"
                        : row.isNearAlert
                          ? "text-warning"
                          : "text-success",
                    )}
                  >
                    {Math.round(row.percent)}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-high">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      row.isOverBudget
                        ? "bg-danger"
                        : row.isNearAlert
                          ? "bg-warning"
                          : "bg-success",
                    )}
                    style={{ width: `${Math.min(row.percent, 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
