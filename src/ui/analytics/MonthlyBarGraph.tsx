import type { MonthlySpendBar } from "@/domain/analytics";
import { formatCompactCurrency } from "@/domain/money";
import { cn } from "@/ui/cn";

interface MonthlyBarGraphProps {
  bars: MonthlySpendBar[];
  currencySymbol: string;
  /** Overall monthly budget, drawn as a dashed reference line when > 0. */
  overallBudget?: number;
  onSelectMonth?: (period: MonthlySpendBar["period"]) => void;
}

/**
 * Spend/income trend bars. Mirrors Android's `MonthlyBarGraph`: scrollable
 * slots, income labels, per-bar amounts, and a year badge under each month.
 */
export function MonthlyBarGraph({
  bars,
  currencySymbol,
  overallBudget = 0,
  onSelectMonth,
}: MonthlyBarGraphProps) {
  const hasOverallBudget = overallBudget > 0;
  const hasIncome = bars.some((bar) => bar.incomeTotal > 0);
  const maxExpense = Math.max(...bars.map((bar) => bar.expenseTotal), 1);
  const maxIncome = Math.max(...bars.map((bar) => bar.incomeTotal), 0);
  const maxReference = Math.max(
    maxExpense,
    hasOverallBudget ? overallBudget * 1.15 : 0,
    hasIncome ? maxIncome * 1.12 : 0,
    1,
  );

  const selectedBar = bars.find((bar) => bar.isSelected) ?? bars[bars.length - 1];
  const selectedSpend = selectedBar?.expenseTotal ?? 0;
  const selectedIncome =
    (selectedBar?.incomeTotal ?? 0) > 0
      ? (selectedBar?.incomeTotal ?? 0)
      : (bars.filter((bar) => bar.incomeTotal > 0).pop()?.incomeTotal ?? 0);
  const isSelectedAboveBudget = hasOverallBudget && selectedSpend > overallBudget;
  const budgetDiff = Math.abs(overallBudget - selectedSpend);
  const budgetFraction = Math.min(Math.max(overallBudget / maxReference, 0.08), 1);

  const slotWidth = hasIncome ? 76 : 66;
  const chartHeight = hasIncome ? 190 : 160;

  return (
    <div className="space-y-2">
      {hasOverallBudget ? (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="rounded-full bg-surface-high px-2.5 py-1 font-mono text-[10px] font-semibold text-on-surface-variant">
            - - Budget {formatCompactCurrency(overallBudget, currencySymbol)}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 font-mono text-[10px] font-bold",
              isSelectedAboveBudget
                ? "bg-danger/15 text-danger"
                : "bg-success/15 text-success",
            )}
          >
            {isSelectedAboveBudget ? "▲" : "▼"}{" "}
            {formatCompactCurrency(budgetDiff, currencySymbol)}{" "}
            {isSelectedAboveBudget ? "Above Budget" : "Below Budget"}
          </span>
        </div>
      ) : null}

      {hasIncome ? (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="rounded-full bg-personal/15 px-2.5 py-1 font-mono text-[10px] font-bold text-personal">
            ● Salary / Income {formatCompactCurrency(selectedIncome, currencySymbol)}
          </span>
          {selectedBar && selectedBar.incomeTotal > 0 ? (
            (() => {
              const net = selectedBar.incomeTotal - selectedSpend;
              return (
                <span
                  className={cn(
                    "font-mono text-[10px] font-semibold",
                    net >= 0 ? "text-success" : "text-danger",
                  )}
                >
                  {net >= 0 ? "+" : "-"}
                  {formatCompactCurrency(Math.abs(net), currencySymbol)} {net >= 0 ? "Saved" : "Deficit"}
                </span>
              );
            })()
          ) : null}
        </div>
      ) : null}

      <div className="relative">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-9 flex h-28 flex-col justify-between"
        >
          {[0, 1, 2, 3].map((step) => (
            <span key={step} className="h-px w-full bg-outline-variant/40" />
          ))}
        </div>
        {hasOverallBudget ? (
          <div
            aria-hidden
            style={{ bottom: `calc(2.25rem + ${budgetFraction * 100}% * 0.72)` }}
            className="pointer-events-none absolute inset-x-1 border-t-2 border-dashed border-on-surface-variant/70"
          />
        ) : null}

        <div
          aria-label="Monthly spend trend"
          className="scrollbar-none flex items-end gap-0.5 overflow-x-auto pb-1"
          style={{ minHeight: chartHeight }}
        >
          {bars.map((bar) => {
            const expenseFraction = Math.min(Math.max(bar.expenseTotal / maxReference, 0.08), 1);
            const incomeFraction = Math.min(Math.max(bar.incomeTotal / maxReference, 0.08), 1);
            const isBarAboveBudget = hasOverallBudget && bar.expenseTotal > overallBudget;
            const isYearStart = bar.period.month === 1;
            const yearBadge =
              isYearStart || bar.isSelected
                ? String(bar.period.year)
                : `'${String(bar.period.year % 100).padStart(2, "0")}`;
            const amountText =
              bar.expenseTotal > 0
                ? `${hasOverallBudget ? (isBarAboveBudget ? "▲" : "▼") : ""}${formatCompactCurrency(bar.expenseTotal, currencySymbol)}`
                : "-";

            return (
              <button
                key={`${bar.period.year}-${bar.period.month}`}
                type="button"
                onClick={() => onSelectMonth?.(bar.period)}
                aria-label={`${bar.label} ${bar.period.year}: spent ${formatCompactCurrency(bar.expenseTotal, currencySymbol)}, income ${formatCompactCurrency(bar.incomeTotal, currencySymbol)}`}
                style={{ width: slotWidth }}
                className={cn(
                  "flex shrink-0 flex-col items-center justify-end rounded-2xl px-0.5 py-1 transition-colors",
                  bar.isSelected && "bg-secondary-container/55",
                )}
              >
                {bar.incomeTotal > 0 ? (
                  <span className="font-mono text-[9px] font-bold text-personal">
                    +{formatCompactCurrency(bar.incomeTotal, currencySymbol)}
                  </span>
                ) : null}
                <span
                  className={cn(
                    "max-w-full truncate font-mono text-[9px]",
                    hasOverallBudget && bar.expenseTotal > 0
                      ? isBarAboveBudget
                        ? "font-bold text-danger"
                        : "font-bold text-success"
                      : bar.isSelected
                        ? "font-bold text-primary"
                        : "text-on-surface-variant",
                  )}
                >
                  {amountText}
                </span>
                <span className="mt-1 flex h-28 items-end justify-center gap-1">
                  <span
                    className={cn(
                      "w-2.5 rounded-t-lg rounded-b-sm transition-all",
                      hasOverallBudget
                        ? bar.isSelected
                          ? isBarAboveBudget
                            ? "bg-danger"
                            : "bg-success"
                          : isBarAboveBudget
                            ? "bg-danger/55"
                            : "bg-success/50"
                        : bar.isSelected
                          ? "bg-primary"
                          : "bg-primary/35",
                    )}
                    style={{ height: `${expenseFraction * 100}%`, minHeight: 6 }}
                  />
                  {bar.incomeTotal > 0 ? (
                    <span
                      className={cn(
                        "w-2.5 rounded-t-lg rounded-b-sm transition-all",
                        bar.isSelected ? "bg-personal" : "bg-personal/60",
                      )}
                      style={{ height: `${incomeFraction * 100}%`, minHeight: 6 }}
                    />
                  ) : null}
                </span>
                <span
                  className={cn(
                    "mt-1 w-full truncate text-center text-[11px]",
                    bar.isSelected
                      ? "font-bold text-on-secondary-container"
                      : "font-medium text-on-surface-variant",
                  )}
                >
                  {bar.label}
                </span>
                <span
                  className={cn(
                    "w-full text-center font-mono text-[9px]",
                    isYearStart || bar.isSelected
                      ? "font-bold text-primary"
                      : "text-on-surface-variant/70",
                  )}
                >
                  {yearBadge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 text-[10px] font-semibold text-on-surface-variant">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-primary" /> Spent
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-personal" /> Received
        </span>
      </div>
    </div>
  );
}
