import { useThemeStore, type ThemeMode } from "@/state/theme";
import { usePreferencesStore } from "@/state/preferences";
import {
  WALLPAPER_COLOR_ACCENTS,
  WALLPAPER_DENSITIES,
  WALLPAPER_STYLES,
} from "@/domain/settings";
import { Card } from "@/ui/components/Card";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { Switch } from "@/ui/components/Switch";
import { WallpaperPattern } from "@/ui/components/FinanceWallpaper";
import { cn } from "@/ui/cn";

const THEME_OPTIONS = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
] as const satisfies ReadonlyArray<{ value: ThemeMode; label: string }>;

const DENSITY_OPTIONS = Object.entries(WALLPAPER_DENSITIES).map(([value, label]) => ({
  value: value as keyof typeof WALLPAPER_DENSITIES,
  label,
}));

export function AppearanceSettings() {
  const mode = useThemeStore((state) => state.mode);
  const amoled = useThemeStore((state) => state.amoled);
  const setMode = useThemeStore((state) => state.setMode);
  const setAmoled = useThemeStore((state) => state.setAmoled);
  const wallpaper = usePreferencesStore((state) => state.wallpaper);
  const setWallpaper = usePreferencesStore((state) => state.setWallpaper);

  return (
    <div className="space-y-4">
      <Card className="space-y-5 p-5">
        <div className="space-y-3">
          <div>
            <h2 className="font-display text-base font-bold">Theme mode</h2>
            <p className="text-sm text-on-surface-variant">
              Follow your device setting or pick a mode for this browser.
            </p>
          </div>
          <SegmentedControl
            ariaLabel="Theme mode"
            options={THEME_OPTIONS}
            value={mode}
            onChange={setMode}
          />
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-outline-variant/40 pt-4">
          <div>
            <h2 className="font-display text-base font-bold">AMOLED black</h2>
            <p className="text-sm text-on-surface-variant">
              Pure black surfaces in dark mode, easier on OLED screens.
            </p>
          </div>
          <Switch
            label="AMOLED black dark theme"
            checked={amoled}
            onChange={setAmoled}
            disabled={mode === "light"}
          />
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold">Finance wallpaper</h2>
            <p className="text-sm text-on-surface-variant">
              A subtle pattern behind the ledger.
            </p>
          </div>
          <Switch
            label="Enable finance wallpaper"
            checked={wallpaper.enabled}
            onChange={(enabled) => setWallpaper({ enabled })}
          />
        </div>

        <div className="relative h-40 overflow-hidden rounded-2xl border border-outline-variant/40 bg-surface-container">
          <WallpaperPattern wallpaper={wallpaper} />
          <div className="absolute right-2 bottom-2 rounded-full bg-surface/90 px-2.5 py-1 text-[10px] font-bold text-on-surface-variant">
            {WALLPAPER_STYLES[wallpaper.style]} · {wallpaper.opacityPercent}%
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Style
          </span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(WALLPAPER_STYLES).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={wallpaper.style === value}
                onClick={() =>
                  setWallpaper({ style: value as keyof typeof WALLPAPER_STYLES })
                }
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                  wallpaper.style === value
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container text-on-surface-variant hover:bg-surface-high",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Accent
          </span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(WALLPAPER_COLOR_ACCENTS).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={wallpaper.colorAccent === value}
                onClick={() =>
                  setWallpaper({ colorAccent: value as keyof typeof WALLPAPER_COLOR_ACCENTS })
                }
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                  wallpaper.colorAccent === value
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-surface-container text-on-surface-variant hover:bg-surface-high",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Density
          </span>
          <SegmentedControl
            ariaLabel="Wallpaper density"
            options={DENSITY_OPTIONS}
            value={wallpaper.density}
            onChange={(density) => setWallpaper({ density })}
          />
        </div>

        <label className="block space-y-1.5">
          <span className="flex items-center justify-between text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Opacity
            <span className="font-mono normal-case">{wallpaper.opacityPercent}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={40}
            step={1}
            value={wallpaper.opacityPercent}
            onChange={(event) => setWallpaper({ opacityPercent: Number(event.target.value) })}
            className="w-full accent-primary"
            aria-label="Wallpaper opacity"
          />
        </label>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="border-b border-outline-variant/40 bg-surface-container px-5 py-3">
          <h2 className="font-display text-sm font-bold tracking-wide">Receipt preview</h2>
        </div>
        <div className="bg-receipt p-5 font-mono text-receipt-ink">
          <div className="flex items-center justify-between border-b border-dashed border-receipt-border pb-3 text-[11px] tracking-[0.16em] text-receipt-muted uppercase">
            <span>One Family</span>
            <span>Monthly ledger</span>
          </div>
          <dl className="space-y-2 py-4 text-sm">
            <div className="flex items-center justify-between">
              <dt>Groceries</dt>
              <dd>₹1,240.00</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>Fuel & Travel</dt>
              <dd>₹860.50</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt>Salary & Income</dt>
              <dd className="text-success">+₹85,000.00</dd>
            </div>
          </dl>
          <div className="flex items-center justify-between border-t border-dashed border-receipt-border pt-3 text-sm font-bold">
            <span>Net</span>
            <span>₹82,899.50</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
