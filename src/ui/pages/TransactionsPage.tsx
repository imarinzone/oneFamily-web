import { useMemo, useState } from "react";
import {
  compareYearMonth,
  currentYearMonth,
  formatYearMonthDisplay,
  yearMonthFromMillis,
} from "@/domain/periods";
import {
  computeCategoryBreakdown,
  computeMerchantBreakdown,
  computeMonthlySummary,
  sortTransactions,
  TRANSACTION_SORT_OPTIONS,
  type TransactionSortOption,
} from "@/domain/ledger";
import { formatCurrency } from "@/domain/money";
import { useLedger } from "@/state/ledger";
import { useTransactionDialogStore } from "@/state/transactionDialog";
import { CategoryDonut } from "@/ui/components/CategoryDonut";
import { EmptyState } from "@/ui/components/EmptyState";
import { Icon } from "@/ui/components/Icon";
import { MonthPeriodSelector } from "@/ui/components/MonthPeriodSelector";
import { PageHeader } from "@/ui/components/PageHeader";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { TransactionCard } from "@/ui/components/TransactionCard";
import { formatPercent } from "@/ui/format";

const VIEW_OPTIONS = [
  { value: "categories", label: "Categories" },
  { value: "merchants", label: "Merchants" },
] as const;

type TransactionsView = (typeof VIEW_OPTIONS)[number]["value"];

export function TransactionsPage() {
  const ledger = useLedger();
  const [period, setPeriod] = useState(currentYearMonth);
  const [view, setView] = useState<TransactionsView>("categories");
  const [sort, setSort] = useState<TransactionSortOption>("DATE_DESC");
  const [selectedMerchant, setSelectedMerchant] = useState<string | null>(null);
  const openEdit = useTransactionDialogStore((state) => state.openEdit);

  const monthTransactions = useMemo(
    () =>
      ledger.transactions.filter(
        (tx) => compareYearMonth(yearMonthFromMillis(tx.transactionDateMillis), period) === 0,
      ),
    [ledger.transactions, period],
  );
  const summary = useMemo(() => computeMonthlySummary(monthTransactions), [monthTransactions]);
  const categoryRows = useMemo(() => computeCategoryBreakdown(monthTransactions), [monthTransactions]);
  const merchantRows = useMemo(() => computeMerchantBreakdown(monthTransactions), [monthTransactions]);
  const sorted = useMemo(() => sortTransactions(monthTransactions, sort), [monthTransactions, sort]);
  const activeMerchant = merchantRows.find((row) => row.merchant === selectedMerchant) ?? null;

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle="Every expense and income entry, grouped by category and merchant."
      />

      <div className="space-y-4">
        <MonthPeriodSelector period={period} onChange={setPeriod} />
        <SegmentedControl
          ariaLabel="Transaction view"
          options={VIEW_OPTIONS}
          value={view}
          onChange={(next) => {
            setView(next);
            setSelectedMerchant(null);
          }}
        />

        {view === "categories" ? (
          categoryRows.length === 0 ? (
            <EmptyState
              icon="donut_large"
              title="No spending this month"
              description={`Nothing recorded for ${formatYearMonthDisplay(period)} yet.`}
            />
          ) : (
            <div className="space-y-4 rounded-3xl border border-outline-variant/40 bg-surface-low p-5">
              <CategoryDonut
                rows={categoryRows}
                total={summary.expenseTotal}
                currencySymbol={ledger.currencySymbol}
              />
              <ul className="space-y-3">
                {categoryRows.map((row) => (
                  <li key={row.category} className="space-y-1.5">
                    <div className="flex items-center gap-2 text-sm">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="flex-1 truncate font-semibold">{row.category}</span>
                      <span className="text-xs text-on-surface-variant">{row.count}×</span>
                      <span className="font-mono text-sm font-bold">
                        {formatCurrency(row.total, ledger.currencySymbol)}
                      </span>
                      <span className="w-9 text-right text-xs text-on-surface-variant">
                        {formatPercent(row.share)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-high">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${row.share * 100}%`, backgroundColor: row.color }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )
        ) : merchantRows.length === 0 ? (
          <EmptyState
            icon="storefront"
            title="No merchants this month"
            description={`Nothing recorded for ${formatYearMonthDisplay(period)} yet.`}
          />
        ) : (
          <div className="overflow-hidden rounded-3xl border border-outline-variant/40 bg-surface-low">
            {merchantRows.map((row, index) => (
              <button
                key={row.merchant}
                type="button"
                onClick={() =>
                  setSelectedMerchant(selectedMerchant === row.merchant ? null : row.merchant)
                }
                aria-expanded={selectedMerchant === row.merchant}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-container ${
                  index > 0 ? "border-t border-outline-variant/30" : ""
                } ${selectedMerchant === row.merchant ? "bg-surface-container" : ""}`}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                  <Icon name="storefront" size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{row.displayName}</span>
                  <span className="block text-xs text-on-surface-variant">
                    {row.count} {row.count === 1 ? "transaction" : "transactions"}
                  </span>
                </span>
                <span className="font-mono text-sm font-bold">
                  {formatCurrency(row.total, ledger.currencySymbol)}
                </span>
                <Icon
                  name={selectedMerchant === row.merchant ? "expand_less" : "expand_more"}
                  size={18}
                  className="text-on-surface-variant"
                />
              </button>
            ))}
          </div>
        )}

        {activeMerchant ? (
          <div className="space-y-1.5">
            <h2 className="px-1 text-[11px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
              {activeMerchant.displayName}
            </h2>
            {activeMerchant.transactions.map((tx) => (
              <TransactionCard
                key={tx.id}
                tx={tx}
                currencySymbol={ledger.currencySymbol}
                onClick={openEdit}
              />
            ))}
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-3 pt-2">
          <h2 className="font-display text-lg font-bold">All entries</h2>
          <label className="flex items-center gap-1.5 text-xs text-on-surface-variant">
            <Icon name="sort" size={16} />
            <select
              aria-label="Sort transactions"
              value={sort}
              onChange={(event) => setSort(event.target.value as TransactionSortOption)}
              className="rounded-full border border-outline-variant/50 bg-surface-low px-3 py-1.5 text-xs font-semibold text-on-surface focus:outline-none"
            >
              {Object.entries(TRANSACTION_SORT_OPTIONS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {sorted.length === 0 ? (
          <EmptyState
            icon="receipt_long"
            title="No entries"
            description="Transactions will appear here once you add some."
          />
        ) : (
          <div className="space-y-1.5">
            {sorted.map((tx) => (
              <TransactionCard
                key={tx.id}
                tx={tx}
                currencySymbol={ledger.currencySymbol}
                onClick={openEdit}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
