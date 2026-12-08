import type { ExpenseTransaction } from "@/domain/models";
import { categoryAccentColor, categoryIconName } from "@/domain/categories";
import { isIncomeTransaction } from "@/domain/ledger";
import { formatCurrency } from "@/domain/money";
import { useQuickCategoryStore } from "@/state/quickCategory";
import { Icon } from "@/ui/components/Icon";
import { cn } from "@/ui/cn";

const TIME_FORMAT = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

interface TransactionCardProps {
  tx: ExpenseTransaction;
  currencySymbol: string;
  onClick?: (tx: ExpenseTransaction) => void;
}

export function TransactionCard({ tx, currencySymbol, onClick }: TransactionCardProps) {
  const income = isIncomeTransaction(tx);
  const accent = categoryAccentColor(tx.category);
  const openQuickCategory = useQuickCategoryStore((state) => state.open);

  return (
    <div
      className={cn(
        "flex w-full items-center gap-1 rounded-2xl border border-outline-variant/30 bg-surface-low pr-1.5 transition-colors",
        onClick && "hover:bg-surface-container",
      )}
    >
      <button
        type="button"
        onClick={() => onClick?.(tx)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 text-left"
      >
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl"
          style={{ backgroundColor: `${accent}1f`, color: accent }}
        >
          <Icon name={categoryIconName(tx.category)} size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{tx.title}</span>
            {tx.isExcludedFromExpense ? (
              <span className="shrink-0 rounded-full bg-surface-high px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-on-surface-variant uppercase">
                Excluded
              </span>
            ) : null}
            {tx.visibility === "SHARED" ? (
              <span className="shrink-0 text-household" title="Shared with household">
                <Icon name="group" size={14} />
              </span>
            ) : null}
          </span>
          <span className="block truncate text-xs text-on-surface-variant">
            {tx.category} · {tx.accountName}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span
            className={cn(
              "font-mono text-sm font-bold tabular-nums",
              income ? "text-success" : "text-on-surface",
            )}
          >
            {income ? "+" : "−"}
            {formatCurrency(tx.amount, currencySymbol)}
          </span>
          <span className="text-[10px] text-on-surface-variant">
            {TIME_FORMAT.format(new Date(tx.transactionDateMillis))}
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-label={`Quick change category for ${tx.title}`}
        title="Quick change category"
        onClick={() => openQuickCategory(tx)}
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-on-surface-variant/70 transition-colors hover:bg-surface-high hover:text-on-surface"
      >
        <Icon name="edit" size={16} />
      </button>
    </div>
  );
}
