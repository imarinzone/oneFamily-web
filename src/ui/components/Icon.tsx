import type { CSSProperties } from "react";
import { iconGlyph } from "@/ui/components/iconGlyphs";
import { cn } from "@/ui/cn";

interface IconProps {
  /** Material Symbols icon name, e.g. "home". */
  name: string;
  className?: string;
  /** Render the filled variant (used for selected navigation items). */
  filled?: boolean;
  size?: number;
  style?: CSSProperties;
}

export function Icon({ name, className, filled = false, size = 24, style }: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("material-symbols-rounded shrink-0", filled && "icon-filled", className)}
      style={{ fontSize: size, ...style }}
    >
      {iconGlyph(name)}
    </span>
  );
}
