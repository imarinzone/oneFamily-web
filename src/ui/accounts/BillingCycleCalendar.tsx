import { formatBillingCycleRange } from "@/domain/accounts";
import { Icon } from "@/ui/components/Icon";
import { cn } from "@/ui/cn";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"] as const;
const MONTH_TITLE = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

interface BillingCycleCalendarProps {
  /** Currently selected cycle start day (1–31). */
  selectedDay: number;
  onSelectDay: (day: number) => void;
  /** Reference date used for the month grid and cycle preview (captured by the caller). */
  referenceMillis: number;
}

/**
 * 7-column calendar grid for picking a credit card's monthly billing cycle
 * start date. Mirrors Android's `BillingCycleCalendarGrid`.
 */
export function BillingCycleCalendar({
  selectedDay,
  onSelectDay,
  referenceMillis,
}: BillingCycleCalendarProps) {
  const clampedSelected = Math.min(Math.max(selectedDay, 1), 31);
  const reference = new Date(referenceMillis);
  const firstOfMonth = new Date(reference.getFullYear(), reference.getMonth(), 1);
  const firstDayOffset = firstOfMonth.getDay();
  const todayDay = reference.getDate();
  const cycleRangeText = formatBillingCycleRange(clampedSelected, 0, referenceMillis, false);
  const totalCells = firstDayOffset + 31;
  const weekRows = Math.ceil(totalCells / 7);

  return (
    <div className="rounded-2xl border border-outline-variant/50 bg-surface-lowest p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon name="calendar_month" size={18} className="shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold">Select billing cycle start date</p>
            <p className="truncate text-[10px] text-on-surface-variant">
              {MONTH_TITLE.format(firstOfMonth)} • Days 1–31
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-primary-container px-2.5 py-1 font-mono text-[11px] font-bold text-on-primary-container">
          Day {clampedSelected}
        </span>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-0.5">
        {WEEKDAYS.map((day, index) => (
          <span
            key={`${day}-${index}`}
            className="text-center text-[10px] font-semibold text-on-surface-variant"
          >
            {day}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: weekRows * 7 }, (_, cellIndex) => {
          const dayNumber = cellIndex - firstDayOffset + 1;
          if (dayNumber < 1 || dayNumber > 31) {
            return <span key={`blank-${cellIndex}`} aria-hidden />;
          }
          const isSelected = dayNumber === clampedSelected;
          const isToday = dayNumber === todayDay;
          return (
            <button
              key={dayNumber}
              type="button"
              aria-pressed={isSelected}
              aria-label={`Billing cycle day ${dayNumber}${isToday ? " (today)" : ""}`}
              onClick={() => onSelectDay(dayNumber)}
              className={cn(
                "flex h-9 items-center justify-center rounded-xl font-mono text-xs transition-colors",
                isSelected
                  ? "bg-primary font-bold text-on-primary"
                  : isToday
                    ? "border border-primary/60 bg-secondary-container/70 font-bold text-on-secondary-container"
                    : "font-medium text-on-surface hover:bg-surface-high",
              )}
            >
              {dayNumber}
            </button>
          );
        })}
      </div>

      <div className="mt-2 rounded-xl bg-surface-high px-3 py-2">
        <p className="font-mono text-[11px] font-bold text-primary">
          Monthly cycle: {cycleRangeText}
        </p>
        <p className="text-[10px] text-on-surface-variant">
          {clampedSelected >= 29
            ? `Resets monthly on Day ${clampedSelected} (or last day in shorter months).`
            : `Starts on Day ${clampedSelected} through Day ${clampedSelected === 1 ? "end of month" : clampedSelected - 1} of next month.`}
        </p>
      </div>
    </div>
  );
}
