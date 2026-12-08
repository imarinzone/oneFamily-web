import type { MonthlySummary } from "@/domain/ledger";
import { formatCurrency } from "@/domain/money";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { LiquidTankOverlay } from "@/ui/components/LiquidTankOverlay";
import { cn } from "@/ui/cn";

interface SummaryHeroCardProps {
  summary: MonthlySummary;
  currencySymbol: string;
  periodLabel: string;
  budgetLimit: number;
}

function budgetTone(percent: number): { bar: string; text: string; label: string } {
  if (percent >= 100) return { bar: "bg-danger", text: "text-danger", label: "Over budget" };
  if (percent >= 80) return { bar: "bg-warning", text: "text-warning", label: "Near limit" };
  return { bar: "bg-success", text: "text-success", label: "On track" };
}

export function SummaryHeroCard({
  summary,
  currencySymbol,
  periodLabel,
  budgetLimit,
}: SummaryHeroCardProps) {
  const percent = budgetLimit > 0 ? (summary.expenseTotal / budgetLimit) * 100 : 0;
  const tone = budgetTone(percent);

  return (
    <Card className="relative overflow-hidden p-5">
      <div className="absolute -top-14 -right-10 size-40 rounded-full bg-primary-container/60 blur-2xl" />
      {budgetLimit > 0 ? (
        <LiquidTankOverlay
          fillFraction={percent / 100}
          isOverLimit={percent >= 100}
          isNearAlert={percent >= 80}
        />
      ) : null}
      <div className="relative">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold tracking-[0.18em] text-on-surface-variant uppercase">
            Spent · {periodLabel}
          </p>
          <span className="flex size-8 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="receipt_long" size={18} />
          </span>
        </div>
        <p className="mt-1 font-display text-4xl font-extrabold tracking-tight">
          {formatCurrency(summary.expenseTotal, currencySymbol)}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-surface-container px-3 py-2.5">
            <p className="flex items-center gap-1 text-[10px] font-bold tracking-[0.12em] text-on-surface-variant uppercase">
              <Icon name="south_west" size={13} className="text-success" />
              Income
            </p>
            <p className="font-mono text-sm font-bold text-success">
              +{formatCurrency(summary.incomeTotal, currencySymbol)}
            </p>
          </div>
          <div className="rounded-2xl bg-surface-container px-3 py-2.5">
            <p className="flex items-center gap-1 text-[10px] font-bold tracking-[0.12em] text-on-surface-variant uppercase">
              <Icon name="north_east" size={13} className={summary.net >= 0 ? "text-success" : "text-danger"} />
              Net
            </p>
            <p
              className={cn(
                "font-mono text-sm font-bold",
                summary.net >= 0 ? "text-success" : "text-danger",
              )}
            >
              {summary.net >= 0 ? "+" : "−"}
              {formatCurrency(Math.abs(summary.net), currencySymbol)}
            </p>
          </div>
        </div>

        {budgetLimit > 0 ? (
          <div className="mt-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-on-surface-variant">
                Budget · {formatCurrency(summary.expenseTotal, currencySymbol)} of{" "}
                {formatCurrency(budgetLimit, currencySymbol)}
              </span>
              <span className={cn("font-bold", tone.text)}>{tone.label}</span>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-surface-high"
              role="progressbar"
              aria-valuenow={Math.round(percent)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Monthly budget used"
            >
              <div
                className={cn("h-full rounded-full transition-all duration-500", tone.bar)}
                style={{ width: `${Math.min(percent, 100)}%` }}
              />
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
