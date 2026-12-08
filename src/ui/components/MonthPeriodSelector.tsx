import {
  compareYearMonth,
  currentYearMonth,
  formatYearMonthDisplay,
  nextMonth,
  previousMonth,
  type YearMonthPeriod,
} from "@/domain/periods";
import { Icon } from "@/ui/components/Icon";

interface MonthPeriodSelectorProps {
  period: YearMonthPeriod;
  onChange: (period: YearMonthPeriod) => void;
}

export function MonthPeriodSelector({ period, onChange }: MonthPeriodSelectorProps) {
  const now = currentYearMonth();
  const isCurrent = compareYearMonth(period, now) === 0;

  return (
    <div className="flex items-center justify-between gap-2 rounded-full border border-outline-variant/50 bg-surface-low p-1.5">
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => onChange(previousMonth(period))}
        className="flex size-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-high hover:text-on-surface"
      >
        <Icon name="chevron_left" size={22} />
      </button>
      <button
        type="button"
        onClick={() => onChange(now)}
        className="flex flex-col items-center rounded-full px-4 py-1 transition-colors hover:bg-surface-high"
        title={isCurrent ? "Current month" : "Jump back to the current month"}
      >
        <span className="font-display text-sm font-bold">{formatYearMonthDisplay(period)}</span>
        {!isCurrent ? (
          <span className="text-[9px] font-bold tracking-[0.14em] text-primary uppercase">
            Back to today
          </span>
        ) : (
          <span className="text-[9px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
            Current month
          </span>
        )}
      </button>
      <button
        type="button"
        aria-label="Next month"
        onClick={() => onChange(nextMonth(period))}
        className="flex size-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-high hover:text-on-surface"
      >
        <Icon name="chevron_right" size={22} />
      </button>
    </div>
  );
}
