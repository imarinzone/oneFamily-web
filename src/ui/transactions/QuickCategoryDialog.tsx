import { useEffect, useMemo, useState } from "react";
import { categoryAccentColor, categoryIconName } from "@/domain/categories";
import { useCategoryOptions } from "@/state/categories";
import { findMatchingOlderTransactions } from "@/domain/merchantCategory";
import { formatCurrency } from "@/domain/money";
import type { ExpenseTransaction } from "@/domain/models";
import { useLedger, useTransactionActions } from "@/state/ledger";
import { useQuickCategoryStore } from "@/state/quickCategory";
import { Icon } from "@/ui/components/Icon";
import { cn } from "@/ui/cn";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-2.5 text-sm focus:border-primary focus:outline-none";

function draftFrom(tx: ExpenseTransaction, category: string) {
  return {
    type: tx.type,
    title: tx.title,
    amount: tx.amount,
    category,
    accountName: tx.accountName,
    paymentMode: tx.paymentMode,
    transactionDateMillis: tx.transactionDateMillis,
    notes: tx.notes,
    tags: tx.tags,
    isExcludedFromExpense: tx.isExcludedFromExpense,
    isShared: tx.visibility === "SHARED",
  };
}

/** Quick category wheel replacement: pick a category, then optionally batch-update older receipts. */
export function QuickCategoryDialog() {
  const tx = useQuickCategoryStore((state) => state.transaction);
  const close = useQuickCategoryStore((state) => state.close);
  const ledger = useLedger();
  const actions = useTransactionActions();

  const [category, setCategory] = useState(() => tx?.category ?? "");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batch, setBatch] = useState<{
    newCategory: string;
    matches: ExpenseTransaction[];
    selected: Set<string>;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        if (batch) setBatch(null);
        else close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [batch, busy, close]);

  const categoryOptions = useCategoryOptions();
  const options = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return categoryOptions.filter((option) => option.toLowerCase().includes(needle));
  }, [categoryOptions, query]);

  if (!tx) return null;

  async function applyCategory(nextCategory: string) {
    if (!tx || busy) return;
    if (nextCategory === tx.category) {
      close();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await actions.save(draftFrom(tx, nextCategory), tx);
      const matches = findMatchingOlderTransactions(
        ledger.transactions,
        { ...tx, category: nextCategory },
        nextCategory,
      );
      if (matches.length > 0) {
        setBatch({
          newCategory: nextCategory,
          matches,
          selected: new Set(matches.map((row) => row.id)),
        });
        setBusy(false);
      } else {
        close();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the category.");
      setBusy(false);
    }
  }

  async function applyBatch() {
    if (!batch || busy) return;
    setBusy(true);
    setError(null);
    try {
      for (const row of batch.matches) {
        if (!batch.selected.has(row.id)) continue;
        await actions.save(draftFrom(row, batch.newCategory), row);
      }
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the transactions.");
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) close();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-category-title"
        className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-outline-variant/40 bg-surface pb-safe shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant/30 px-5 py-4">
          <div className="min-w-0">
            <h2 id="quick-category-title" className="truncate font-display text-lg font-bold">
              {batch ? "Update older receipts?" : "Change category"}
            </h2>
            <p className="truncate text-xs text-on-surface-variant">
              {batch
                ? `${batch.matches.length} earlier “${tx.title}” transactions`
                : `${tx.title} · ${formatCurrency(tx.amount, ledger.currencySymbol)}`}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close quick category"
            disabled={busy}
            onClick={() => (batch ? setBatch(null) : close())}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high disabled:opacity-50"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        {batch ? (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-secondary-container px-3 py-1 text-xs font-bold text-on-secondary-container">
                {batch.selected.size} of {batch.matches.length} selected
              </span>
              <button
                type="button"
                onClick={() =>
                  setBatch({
                    ...batch,
                    selected:
                      batch.selected.size === batch.matches.length
                        ? new Set()
                        : new Set(batch.matches.map((row) => row.id)),
                  })
                }
                className="text-xs font-bold text-primary hover:underline"
              >
                {batch.selected.size === batch.matches.length ? "Clear all" : "Select all"}
              </button>
            </div>
            <p className="text-sm text-on-surface-variant">
              Move these older transactions to <strong>{batch.newCategory}</strong>.
            </p>
            <ul className="space-y-2">
              {batch.matches.map((row) => {
                const checked = batch.selected.has(row.id);
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      aria-pressed={checked}
                      onClick={() => {
                        const next = new Set(batch.selected);
                        if (checked) next.delete(row.id);
                        else next.add(row.id);
                        setBatch({ ...batch, selected: next });
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors",
                        checked
                          ? "border-primary/50 bg-primary-container/40"
                          : "border-outline-variant/40 bg-surface-low",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-md border",
                          checked
                            ? "border-primary bg-primary text-on-primary"
                            : "border-outline-variant",
                        )}
                      >
                        {checked ? <Icon name="check" size={14} /> : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{row.title}</span>
                        <span className="block truncate text-[11px] text-on-surface-variant">
                          {row.category} ·{" "}
                          {new Date(row.transactionDateMillis).toLocaleDateString()}
                        </span>
                      </span>
                      <span className="font-mono text-xs font-bold">
                        {formatCurrency(row.amount, ledger.currencySymbol)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {error ? (
              <p
                role="alert"
                className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
              >
                {error}
              </p>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void applyBatch();
                }}
                className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                {busy
                  ? "Updating…"
                  : batch.selected.size === 0
                    ? "Skip"
                    : `Update ${batch.selected.size} receipts`}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={close}
                className="rounded-full bg-surface-high px-5 py-2.5 text-sm font-bold text-on-surface-variant disabled:opacity-50"
              >
                Skip
              </button>
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3 px-5 py-4">
            <input
              className={inputClass}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search categories…"
              aria-label="Search categories"
            />
            <div className="min-h-0 flex-1 overflow-y-auto">
              {options.length === 0 ? (
                <p className="py-6 text-center text-sm text-on-surface-variant">
                  No categories match “{query}”.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {options.map((option) => {
                    const accent = categoryAccentColor(option);
                    const selected = option === category;
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={busy}
                        aria-pressed={selected}
                        onClick={() => {
                          setCategory(option);
                          void applyCategory(option);
                        }}
                        className={cn(
                          "flex items-center gap-2 rounded-2xl border p-2.5 text-left text-xs font-semibold transition-colors disabled:opacity-50",
                          selected
                            ? "border-primary bg-primary-container/40"
                            : "border-outline-variant/40 bg-surface-low hover:bg-surface-container",
                        )}
                      >
                        <span
                          className="flex size-8 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${accent}1f`, color: accent }}
                        >
                          <Icon name={categoryIconName(option)} size={17} />
                        </span>
                        <span className="min-w-0 truncate">{option}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {error ? (
              <p
                role="alert"
                className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
              >
                {error}
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

/** Rendered once by the shell. */
export function QuickCategoryDialogHost() {
  const tx = useQuickCategoryStore((state) => state.transaction);
  if (!tx) return null;
  return <QuickCategoryDialog key={tx.id} />;
}
