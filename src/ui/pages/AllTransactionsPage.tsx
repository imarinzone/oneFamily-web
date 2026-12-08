import { useMemo, useState } from "react";
import {
  currentYearMonth,
  DATE_RANGE_PRESET_ORDER,
  formatDateRangePresetLabel,
  formatYearMonthDisplay,
  filterTransactionsByPreset,
  yearMonthFromMillis,
  type DateRangePreset,
  type MillisRange,
} from "@/domain/periods";
import { matchesSearch } from "@/domain/ledger";
import { formatCurrency } from "@/domain/money";
import { useLedger } from "@/state/ledger";
import { useTransactionDialogStore } from "@/state/transactionDialog";
import { EmptyState } from "@/ui/components/EmptyState";
import { Icon } from "@/ui/components/Icon";
import { PageHeader } from "@/ui/components/PageHeader";
import { TransactionCard } from "@/ui/components/TransactionCard";

export function AllTransactionsPage() {
  const ledger = useLedger();
  const openEdit = useTransactionDialogStore((state) => state.openEdit);
  const [preset, setPreset] = useState<DateRangePreset>("MONTH");
  const [customRange, setCustomRange] = useState<MillisRange | null>(null);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const inRange = filterTransactionsByPreset(
      ledger.transactions,
      preset,
      currentYearMonth(),
      customRange,
    );
    return inRange
      .filter((tx) => matchesSearch(tx, search))
      .sort((a, b) => b.transactionDateMillis - a.transactionDateMillis);
  }, [ledger.transactions, preset, customRange, search]);

  const total = useMemo(
    () =>
      filtered.reduce(
        (sum, tx) =>
          tx.type === "INCOME" || tx.category === "Salary & Income"
            ? sum
            : sum + Math.max(tx.amount - tx.refundedAmount, 0),
        0,
      ),
    [filtered],
  );

  const groups = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const tx of filtered) {
      const period = yearMonthFromMillis(tx.transactionDateMillis);
      const key = `${period.year}-${period.month}`;
      const list = map.get(key) ?? [];
      list.push(tx);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([key, rows]) => {
      const [year, month] = key.split("-").map(Number);
      return { key, label: formatYearMonthDisplay({ year, month }), rows };
    });
  }, [filtered]);

  return (
    <div>
      <PageHeader
        title="All transactions"
        subtitle="The complete ledger across months, accounts, and family members."
      />

      <div className="space-y-4">
        <label className="flex items-center gap-2 rounded-full border border-outline-variant/50 bg-surface-low px-4 py-2.5">
          <Icon name="search" size={20} className="text-on-surface-variant" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search title, category, account, notes, tags…"
            aria-label="Search transactions"
            className="w-full bg-transparent text-sm placeholder:text-on-surface-variant/60 focus:outline-none"
          />
          {search ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch("")}
              className="text-on-surface-variant hover:text-on-surface"
            >
              <Icon name="close" size={18} />
            </button>
          ) : null}
        </label>

        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {DATE_RANGE_PRESET_ORDER.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={preset === option}
              onClick={() => setPreset(option)}
              className={
                preset === option
                  ? "shrink-0 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-on-primary"
                  : "shrink-0 rounded-full border border-outline-variant/50 bg-surface-low px-3.5 py-1.5 text-xs font-semibold text-on-surface-variant hover:bg-surface-high"
              }
            >
              {formatDateRangePresetLabel(option, currentYearMonth(), customRange)}
            </button>
          ))}
        </div>

        {preset === "CUSTOM" ? (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-outline-variant/40 bg-surface-low p-3 text-sm">
            <label className="flex items-center gap-2">
              <span className="text-xs font-bold text-on-surface-variant uppercase">From</span>
              <input
                type="date"
                aria-label="Range start"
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
                aria-label="Range end"
                className="rounded-xl border border-outline-variant/50 bg-surface-container px-2 py-1.5"
                value={
                  customRange ? new Date(customRange[1]).toISOString().slice(0, 10) : ""
                }
                onChange={(event) => {
                  const end = new Date(`${event.target.value}T23:59:59.999`).getTime();
                  if (!Number.isFinite(end)) return;
                  setCustomRange([customRange?.[0] ?? Date.now(), end]);
                }}
              />
            </label>
          </div>
        ) : null}

        <div className="flex items-center justify-between rounded-2xl bg-surface-container px-4 py-2.5 text-sm">
          <span className="text-on-surface-variant">
            {filtered.length} {filtered.length === 1 ? "entry" : "entries"}
          </span>
          <span className="font-mono font-bold">
            {formatCurrency(total, ledger.currencySymbol)} spent
          </span>
        </div>

        {groups.length === 0 ? (
          <EmptyState
            icon="manage_search"
            title="No matching transactions"
            description="Try a different range or search term."
          />
        ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <section key={group.key} className="space-y-1.5">
                <h2 className="px-1 text-[11px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
                  {group.label}
                </h2>
                {group.rows.map((tx) => (
                  <TransactionCard
                    key={tx.id}
                    tx={tx}
                    currencySymbol={ledger.currencySymbol}
                    onClick={openEdit}
                  />
                ))}
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
