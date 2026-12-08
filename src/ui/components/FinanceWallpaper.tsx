import type { CSSProperties } from "react";
import type { WallpaperSettings } from "@/domain/settings";
import { WALLPAPER_DENSITY_MULTIPLIERS } from "@/domain/settings";
import { usePreferencesStore } from "@/state/preferences";
import { cn } from "@/ui/cn";

const ACCENT_COLORS: Record<string, string> = {
  THEME_ADAPTIVE: "var(--primary)",
  EMERALD_MINT: "#10B981",
  ROYAL_GOLD: "#D4A72C",
  OCEAN_SLATE: "#0EA5E9",
  WARM_CORAL: "#F97316",
};

function accentFor(wallpaper: WallpaperSettings): string {
  return ACCENT_COLORS[wallpaper.colorAccent] ?? "var(--primary)";
}

const DOODLE_MOTIFS = ["₹", "%", "✓", "↑", "↓", "★", "◈", "≈", "＋", "−", "¤", "∑"];
const EMOJI_MOTIFS = ["₹", "🪙", "💸", "📈", "🧾", "💳", "🏦", "🛒", "⛽", "🍽️", "🏠", "💡"];

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Builds a small repeating SVG tile of motifs as a data URI. */
function buildPatternTile(motifs: string[], color: string, cell: number): string {
  const tile = cell * 3;
  const items = motifs
    .slice(0, 9)
    .map((motif, index) => {
      const x = ((index % 3) + 0.5) * cell;
      const y = (Math.floor(index / 3) + 0.5) * cell;
      const rotation = ((index * 47) % 60) - 30;
      return `<text x="${x}" y="${y}" font-size="${(cell * 0.38).toFixed(1)}" fill="${color}" text-anchor="middle" dominant-baseline="central" transform="rotate(${rotation} ${x} ${y})" font-family="system-ui, sans-serif">${escapeXml(motif)}</text>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}">${items}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

interface WallpaperPatternProps {
  wallpaper: WallpaperSettings;
  className?: string;
}

/** The raw pattern layer, reusable in previews and the app background. */
export function WallpaperPattern({ wallpaper, className }: WallpaperPatternProps) {
  const color = accentFor(wallpaper);
  const cell = Math.round(54 * WALLPAPER_DENSITY_MULTIPLIERS[wallpaper.density]);

  let style: CSSProperties;
  if (wallpaper.style === "MINIMAL_GEOMETRIC") {
    style = {
      backgroundImage: `linear-gradient(${color} 1px, transparent 1px), linear-gradient(90deg, ${color} 1px, transparent 1px)`,
      backgroundSize: `${cell}px ${cell}px`,
    };
  } else {
    const motifs =
      wallpaper.style === "FINANCE_ICONS_AND_EMOJIS" ? EMOJI_MOTIFS : DOODLE_MOTIFS;
    const tile = buildPatternTile(motifs, color, cell);
    style = { backgroundImage: tile, backgroundSize: `${cell * 3}px ${cell * 3}px` };
  }

  return (
    <div
      aria-hidden="true"
      data-testid="finance-wallpaper"
      className={cn("pointer-events-none h-full w-full", className)}
      style={{ ...style, opacity: Math.min(Math.max(wallpaper.opacityPercent, 0), 60) / 100 }}
    />
  );
}

/** Fixed, app-wide finance wallpaper behind the content. */
export function FinanceWallpaper() {
  const wallpaper = usePreferencesStore((state) => state.wallpaper);
  if (!wallpaper.enabled) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-0">
      <WallpaperPattern wallpaper={wallpaper} />
    </div>
  );
}
