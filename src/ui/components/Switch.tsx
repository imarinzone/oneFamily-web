import { cn } from "@/ui/cn";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-8 w-14 shrink-0 rounded-full transition-colors duration-200",
        checked ? "bg-primary" : "border border-outline bg-surface-highest",
        disabled && "opacity-40",
      )}
    >
      <span
        className={cn(
          "absolute top-1 left-1 block rounded-full transition-all duration-200",
          checked ? "h-6 w-6 translate-x-6 bg-on-primary" : "h-6 w-6 bg-outline",
        )}
      />
    </button>
  );
}
