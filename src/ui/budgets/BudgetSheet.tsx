import { useEffect, useMemo, useState } from "react";
import { useCategoryOptions } from "@/state/categories";
import { computeCategoryBudgetProgress } from "@/domain/budgets";
import type { CategoryBudget } from "@/domain/models";
import { currentYearMonth } from "@/domain/periods";
import { formatCurrency } from "@/domain/money";
import { useBudgetActions, useLedger } from "@/state/ledger";
import { Icon } from "@/ui/components/Icon";
import { cn } from "@/ui/cn";

const inputClass =
  "w-full rounded-xl border border-outline-variant/60 bg-surface-container px-3 py-2 text-sm focus:border-primary focus:outline-none";

interface BudgetSheetProps {
  onClose: () => void;
}

export function BudgetSheet({ onClose }: BudgetSheetProps) {
  const categoryOptions = useCategoryOptions();
  const ledger = useLedger();
  const actions = useBudgetActions();
  const period = currentYearMonth();

  const overallLimit =
    ledger.household?.monthlyBudgetLimit || ledger.profile?.personalMonthlyBudget || 0;
  const progress = useMemo(
    () => computeCategoryBudgetProgress(ledger.budgets, ledger.transactions, period),
    [ledger.budgets, ledger.transactions, period],
  );

  const [overall, setOverall] = useState(String(overallLimit || ""));
  const [draftCategory, setDraftCategory] = useState("Groceries");
  const [draftLimit, setDraftLimit] = useState("");
  const [draftThreshold, setDraftThreshold] = useState("80");
  const [limitEdits, setLimitEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function handleSaveOverall() {
    const amount = Number.parseFloat(overall);
    if (!Number.isFinite(amount) || amount < 0) {
      setError("Enter a valid overall budget (0 clears it).");
      return;
    }
    void run(() => actions.setOverallBudget(amount));
  }

  function handleAddBudget() {
    const limit = Number.parseFloat(draftLimit);
    if (!Number.isFinite(limit) || limit <= 0) {
      setError("Enter a category limit greater than zero.");
      return;
    }
    const threshold = Math.min(Math.max(Number.parseInt(draftThreshold, 10) || 80, 1), 100);
    const existing = ledger.budgets.find(
      (budget) => budget.category.toLowerCase() === draftCategory.trim().toLowerCase(),
    );
    const budget: CategoryBudget = {
      id: existing?.id ?? crypto.randomUUID(),
      userId: ledger.userId ?? "",
      householdId: ledger.household?.id ?? "",
      category: draftCategory.trim(),
      monthlyLimit: limit,
      alertThresholdPercent: threshold,
      memberUids: ledger.household?.memberUids ?? [],
      createdAtMillis: existing?.createdAtMillis ?? Date.now(),
      updatedAtMillis: Date.now(),
    };
    void run(async () => {
      await actions.save(budget);
      setDraftLimit("");
    });
  }

  function handleUpdateLimit(budget: CategoryBudget) {
    const raw = limitEdits[budget.id];
    const limit = Number.parseFloat(raw ?? "");
    if (!Number.isFinite(limit) || limit <= 0) {
      setError("Enter a limit greater than zero.");
      return;
    }
    void run(() => actions.save({ ...budget, monthlyLimit: limit }));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="budget-sheet-title"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-outline-variant/40 bg-surface pb-safe shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant/30 px-5 py-4">
          <h2 id="budget-sheet-title" className="font-display text-lg font-bold">
            Budgets
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="space-y-2">
            <h3 className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Overall monthly budget
            </h3>
            <div className="flex items-center gap-2">
              <span className="flex flex-1 items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container px-3">
                <span className="text-sm font-bold text-on-surface-variant">
                  {ledger.currencySymbol}
                </span>
                <input
                  className="w-full bg-transparent py-2 font-mono text-sm focus:outline-none"
                  inputMode="decimal"
                  value={overall}
                  onChange={(event) => setOverall(event.target.value)}
                  placeholder="0"
                  aria-label="Overall monthly budget"
                />
              </span>
              <button
                type="button"
                onClick={handleSaveOverall}
                disabled={busy}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                Save
              </button>
            </div>
            <p className="text-xs text-on-surface-variant">
              {ledger.household
                ? `Saved on ${ledger.household.name}.`
                : "Saved to your personal profile."}{" "}
              Set 0 to clear.
            </p>
          </div>

          <div className="space-y-2 border-t border-outline-variant/40 pt-4">
            <h3 className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Category budgets
            </h3>
            {progress.length === 0 ? (
              <p className="text-sm text-on-surface-variant">No category budgets yet.</p>
            ) : (
              <ul className="space-y-2">
                {progress.map((row) => {
                  const budget = ledger.budgets.find((item) => item.id === row.budgetId);
                  if (!budget) return null;
                  return (
                    <li
                      key={row.budgetId}
                      className="rounded-2xl bg-surface-container px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: row.color }}
                        />
                        <span className="flex-1 truncate text-sm font-semibold">{row.category}</span>
                        <span className="font-mono text-xs text-on-surface-variant">
                          {formatCurrency(row.spent, ledger.currencySymbol)} /{" "}
                          {formatCurrency(row.limit, ledger.currencySymbol)}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-high">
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
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          className={inputClass}
                          inputMode="decimal"
                          aria-label={`Limit for ${row.category}`}
                          value={limitEdits[budget.id] ?? String(budget.monthlyLimit)}
                          onChange={(event) =>
                            setLimitEdits((prev) => ({ ...prev, [budget.id]: event.target.value }))
                          }
                        />
                        <button
                          type="button"
                          aria-label={`Save ${row.category} budget`}
                          onClick={() => handleUpdateLimit(budget)}
                          disabled={busy}
                          className="flex size-9 items-center justify-center rounded-xl bg-primary-container text-on-primary-container disabled:opacity-50"
                        >
                          <Icon name="check" size={18} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${row.category} budget`}
                          onClick={() => void run(() => actions.remove(budget))}
                          disabled={busy}
                          className="flex size-9 items-center justify-center rounded-xl bg-error-container text-on-error-container disabled:opacity-50"
                        >
                          <Icon name="delete" size={18} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="space-y-2 rounded-2xl bg-surface-container p-3">
            <h3 className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Add or update a category budget
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                className={inputClass}
                list="budget-category-options"
                value={draftCategory}
                onChange={(event) => setDraftCategory(event.target.value)}
                placeholder="Category"
                aria-label="Budget category"
              />
              <datalist id="budget-category-options">
                {categoryOptions.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
              <input
                className={inputClass}
                inputMode="decimal"
                value={draftLimit}
                onChange={(event) => setDraftLimit(event.target.value)}
                placeholder="Monthly limit"
                aria-label="New budget limit"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                className={inputClass}
                inputMode="numeric"
                value={draftThreshold}
                onChange={(event) => setDraftThreshold(event.target.value)}
                placeholder="Alert %"
                aria-label="Alert threshold"
              />
              <button
                type="button"
                onClick={handleAddBudget}
                disabled={busy}
                className="shrink-0 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                Save
              </button>
            </div>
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
      </div>
    </div>
  );
}
