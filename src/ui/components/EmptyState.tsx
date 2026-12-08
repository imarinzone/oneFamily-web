import { Icon } from "@/ui/components/Icon";

interface EmptyStateProps {
  icon: string;
  title: string;
  description: string;
  badge?: string;
}

export function EmptyState({ icon, title, description, badge }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-outline-variant bg-surface-low/60 px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
        <Icon name={icon} size={28} />
      </span>
      <div className="space-y-1">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <p className="mx-auto max-w-sm text-sm text-on-surface-variant">{description}</p>
      </div>
      {badge ? (
        <span className="rounded-full bg-surface-high px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
          {badge}
        </span>
      ) : null}
    </div>
  );
}
