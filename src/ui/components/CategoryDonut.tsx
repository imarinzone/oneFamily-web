import type { CategoryBreakdownRow } from "@/domain/ledger";
import { formatCurrency } from "@/domain/money";

interface CategoryDonutProps {
  rows: CategoryBreakdownRow[];
  total: number;
  currencySymbol: string;
}

const SIZE = 180;
const STROKE = 22;

export function CategoryDonut({ rows, total, currencySymbol }: CategoryDonutProps) {
  const radius = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const visible = rows.filter((row) => row.share > 0).slice(0, 7);
  const segments = visible.map((row, index) => ({
    row,
    dash: row.share * circumference,
    offset: visible.slice(0, index).reduce((sum, previous) => sum + previous.share, 0) * circumference,
  }));

  return (
    <div className="relative mx-auto" style={{ width: SIZE, height: SIZE }}>
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="-rotate-90"
        role="img"
        aria-label="Spending by category"
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-container-high)"
          strokeWidth={STROKE}
        />
        {segments.map(({ row, dash, offset }) => (
          <circle
            key={row.category}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={radius}
            fill="none"
            stroke={row.color}
            strokeWidth={STROKE}
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeDashoffset={-offset}
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-center">
        <span className="text-[10px] font-bold tracking-[0.16em] text-on-surface-variant uppercase">
          Spent
        </span>
        <span className="font-display text-xl font-extrabold tracking-tight">
          {formatCurrency(total, currencySymbol)}
        </span>
        <span className="text-[10px] text-on-surface-variant">
          {rows.length} {rows.length === 1 ? "category" : "categories"}
        </span>
      </div>
    </div>
  );
}
