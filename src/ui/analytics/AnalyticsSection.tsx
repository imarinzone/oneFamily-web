import { useMemo, useState } from "react";
import type { ExpenseTransaction } from "@/domain/models";
import {
  computeAccountBreakdown,
  computeMemberBreakdown,
  computeMonthlySpendBars,
} from "@/domain/analytics";
import { computeCategoryBreakdown, computeMonthlySummary } from "@/domain/ledger";
import { formatCurrency } from "@/domain/money";
import {
  DATE_RANGE_PRESET_ORDER,
  computeDateRangeBounds,
  filterTransactionsByPreset,
  formatDateRangePresetLabel,
  type DateRangePreset,
  type MillisRange,
  type YearMonthPeriod,
} from "@/domain/periods";
import { useLedger } from "@/state/ledger";
import { MonthlyBarGraph } from "@/ui/analytics/MonthlyBarGraph";
import { Icon } from "@/ui/components/Icon";
import { cn } from "@/ui/cn";

interface AnalyticsSectionProps {
  period: YearMonthPeriod;
  /** Optional filtered ledger (Home scope + member filters). Defaults to every transaction. */
  transactions?: ExpenseTransaction[];
}

export function AnalyticsSection({ period, transactions }: AnalyticsSectionProps) {
  const ledger = useLedger();
  const [preset, setPreset] = useState<DateRangePreset>("MONTH");
  const [customRange, setCustomRange] = useState<MillisRange | null>(null);
  const source = transactions ?? ledger.transactions;

  const filtered = useMemo(
    () => filterTransactionsByPreset(source, preset, period, customRange),
    [source, preset, period, customRange],
  );
  const summary = useMemo(() => computeMonthlySummary(filtered), [filtered]);
  const bars = useMemo(
    () => computeMonthlySpendBars(source, period),
    [source, period],
  );
  const categoryRows = useMemo(() => computeCategoryBreakdown(filtered), [filtered]);
  const accountRows = useMemo(() => computeAccountBreakdown(filtered), [filtered]);
  const memberRows = useMemo(
    () => computeMemberBreakdown(filtered, ledger.userName),
    [filtered, ledger.userName],
  );

  const bounds = computeDateRangeBounds(preset, period, customRange);

  return (
    <div className="space-y-4">
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {DATE_RANGE_PRESET_ORDER.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={preset === option}
            onClick={() => setPreset(option)}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
              preset === option
                ? "bg-primary text-on-primary"
                : "border border-outline-variant/50 bg-surface-low text-on-surface-variant hover:bg-surface-high",
            )}
          >
            {formatDateRangePresetLabel(option, period, customRange)}
          </button>
        ))}
      </div>

      {preset === "CUSTOM" ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-outline-variant/40 bg-surface-low p-3 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-xs font-bold text-on-surface-variant uppercase">From</span>
            <input
              type="date"
              aria-label="Analysis range start"
              className="rounded-xl border border-outline-variant/50 bg-surface-container px-2 py-1.5"
              value={customRange ? new Date(customRange[0]).toISOString().slice(0, 10) : ""}
              onChange={(event) => {
                const start = new Date(`${event.target.value}T00:00:00`).getTime();
                if (!Number.isFinite(start)) return;
                setCustomRange([start, customRange?.[1] ?? Date.now()]);
              }}
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="text-xs font-bold text-on-surface-variant uppercase">To</span>
            <input
              type="date"
              aria-label="Analysis range end"
              className="rounded-xl border border-outline-variant/50 bg-surface-container px-2 py-1.5"
              value={customRange ? new Date(customRange[1]).toISOString().slice(0, 10) : ""}
              onChange={(event) => {
                const end = new Date(`${event.target.value}T23:59:59.999`).getTime();
                if (!Number.isFinite(end)) return;
                setCustomRange([customRange?.[0] ?? Date.now(), end]);
              }}
            />
          </label>
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-surface-container px-3 py-3">
          <p className="text-[10px] font-bold tracking-[0.12em] text-on-surface-variant uppercase">
            Spent
          </p>
          <p className="mt-0.5 truncate font-mono text-sm font-bold">
            {formatCurrency(summary.expenseTotal, ledger.currencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container px-3 py-3">
          <p className="text-[10px] font-bold tracking-[0.12em] text-on-surface-variant uppercase">
            Received
          </p>
          <p className="mt-0.5 truncate font-mono text-sm font-bold text-success">
            {formatCurrency(summary.incomeTotal, ledger.currencySymbol)}
          </p>
        </div>
        <div className="rounded-2xl bg-surface-container px-3 py-3">
          <p className="text-[10px] font-bold tracking-[0.12em] text-on-surface-variant uppercase">
            Net
          </p>
          <p
            className={cn(
              "mt-0.5 truncate font-mono text-sm font-bold",
              summary.net >= 0 ? "text-success" : "text-danger",
            )}
          >
            {summary.net >= 0 ? "+" : "−"}
            {formatCurrency(Math.abs(summary.net), ledger.currencySymbol)}
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-outline-variant/40 bg-surface-low p-4">
        <h2 className="mb-3 font-display text-sm font-bold">Last 6 months</h2>
        <MonthlyBarGraph bars={bars} currencySymbol={ledger.currencySymbol} />
      </div>

      <div className="rounded-3xl border border-outline-variant/40 bg-surface-low p-4">
        <h2 className="mb-3 font-display text-sm font-bold">By category</h2>
        {categoryRows.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No expenses in this range.</p>
        ) : (
          <ul className="space-y-2.5">
            {categoryRows.slice(0, 8).map((row) => (
              <li key={row.category} className="flex items-center gap-2 text-sm">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: row.color }}
                />
                <span className="flex-1 truncate">{row.category}</span>
                <span className="font-mono text-xs font-bold">
                  {formatCurrency(row.total, ledger.currencySymbol)}
                </span>
                <span className="w-9 text-right text-[11px] text-on-surface-variant">
                  {Math.round(row.share * 100)}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-3xl border border-outline-variant/40 bg-surface-low p-4">
        <h2 className="mb-3 font-display text-sm font-bold">By account</h2>
        {accountRows.length === 0 ? (
          <p className="text-sm text-on-surface-variant">No account activity in this range.</p>
        ) : (
          <ul className="space-y-2.5">
            {accountRows.map((row) => (
              <li key={row.accountName} className="flex items-center gap-2 text-sm">
                <Icon name="account_balance" size={16} className="text-on-surface-variant" />
                <span className="flex-1 truncate">{row.accountName}</span>
                <span className="font-mono text-xs font-bold">
                  {formatCurrency(row.total, ledger.currencySymbol)}
                </span>
                <span className="w-9 text-right text-[11px] text-on-surface-variant">
                  {Math.round(row.share * 100)}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {memberRows.length > 1 ? (
        <div className="rounded-3xl border border-outline-variant/40 bg-surface-low p-4">
          <h2 className="mb-3 font-display text-sm font-bold">By family member</h2>
          <ul className="space-y-2.5">
            {memberRows.map((row) => (
              <li key={row.memberKey} className="flex items-center gap-2 text-sm">
                <span
                  className="flex size-6 items-center justify-center rounded-full text-[9px] font-bold text-white"
                  style={{ backgroundColor: row.color }}
                >
                  {row.displayName.slice(0, 2).toUpperCase()}
                </span>
                <span className="flex-1 truncate">{row.displayName}</span>
                <span className="font-mono text-xs font-bold">
                  {formatCurrency(row.total, ledger.currencySymbol)}
                </span>
                <span className="w-9 text-right text-[11px] text-on-surface-variant">
                  {Math.round(row.share * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {bounds ? (
        <p className="px-1 text-center text-[11px] text-on-surface-variant">
          Showing {new Date(bounds[0]).toLocaleDateString()} –{" "}
          {new Date(bounds[1]).toLocaleDateString()}
        </p>
      ) : null}
    </div>
  );
}
