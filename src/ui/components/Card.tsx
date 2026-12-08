import type { HTMLAttributes } from "react";
import { cn } from "@/ui/cn";

/** Rounded surface card used across every page. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-outline-variant/40 bg-surface-low shadow-card",
        className,
      )}
      {...props}
    />
  );
}
