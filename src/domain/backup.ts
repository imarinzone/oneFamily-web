/** Settings & rules backup, the web counterpart of Android's JSON backup. */

import type { LearnedMerchantRule } from "@/domain/rules";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  WALLPAPER_COLOR_ACCENTS,
  WALLPAPER_DENSITIES,
  WALLPAPER_STYLES,
  type NotificationPreferences,
  type WallpaperSettings,
} from "@/domain/settings";

export interface BackupPreferences {
  wallpaper: WallpaperSettings;
  notifications: NotificationPreferences;
  expertModeEnabled: boolean;
  crashReportingEnabled: boolean;
  selfTransfersAutoExcluded: boolean;
}

export interface OneFamilyBackup {
  app: "one-family-web";
  version: 1;
  exportedAtMillis: number;
  currencySymbol: string;
  preferences: BackupPreferences;
  learnedRules: LearnedMerchantRule[];
}

export function buildBackup(input: {
  currencySymbol: string;
  preferences: BackupPreferences;
  learnedRules: LearnedMerchantRule[];
}): string {
  const backup: OneFamilyBackup = {
    app: "one-family-web",
    version: 1,
    exportedAtMillis: Date.now(),
    currencySymbol: input.currencySymbol,
    preferences: input.preferences,
    learnedRules: input.learnedRules,
  };
  return JSON.stringify(backup, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function oneOf<T extends string>(value: unknown, options: Record<T, string>, fallback: T): T {
  return typeof value === "string" && value in options ? (value as T) : fallback;
}

function readWallpaper(value: unknown): WallpaperSettings {
  if (!isRecord(value)) {
    return {
      enabled: true,
      style: "WHATSAPP_DOODLES",
      colorAccent: "THEME_ADAPTIVE",
      density: "BALANCED",
      opacityPercent: 11,
    };
  }
  return {
    enabled: readBoolean(value.enabled, true),
    style: oneOf(value.style, WALLPAPER_STYLES, "WHATSAPP_DOODLES"),
    colorAccent: oneOf(value.colorAccent, WALLPAPER_COLOR_ACCENTS, "THEME_ADAPTIVE"),
    density: oneOf(value.density, WALLPAPER_DENSITIES, "BALANCED"),
    opacityPercent: Math.min(Math.max(readNumber(value.opacityPercent, 11), 0), 60),
  };
}

function readNotifications(value: unknown): NotificationPreferences {
  const defaults = DEFAULT_NOTIFICATION_PREFERENCES;
  if (!isRecord(value)) return defaults;
  const result = { ...defaults };
  for (const key of Object.keys(defaults) as Array<keyof NotificationPreferences>) {
    const fallback = defaults[key];
    if (typeof fallback === "boolean") {
      result[key] = readBoolean(value[key], fallback) as never;
    } else {
      result[key] = readNumber(value[key], fallback) as never;
    }
  }
  return result;
}

function readLearnedRule(value: unknown): LearnedMerchantRule | null {
  if (!isRecord(value)) return null;
  const merchantKey = readString(value.merchantKey, "").trim();
  if (!merchantKey) return null;
  return {
    id: readString(value.id, crypto.randomUUID()),
    merchantKey,
    matchTokens: Array.isArray(value.matchTokens)
      ? value.matchTokens.filter((token): token is string => typeof token === "string")
      : [merchantKey],
    displayName: readString(value.displayName, merchantKey),
    sampleTitle: readString(value.sampleTitle, ""),
    learnedCategory: readString(value.learnedCategory, ""),
    autoExclude: readBoolean(value.autoExclude, false),
    explicitExcludeOverride: readBoolean(value.explicitExcludeOverride, false),
    isEnabled: readBoolean(value.isEnabled, true),
    isUserCreated: readBoolean(value.isUserCreated, true),
    hitCount: Math.max(readNumber(value.hitCount, 0), 0),
    updatedAtMillis: readNumber(value.updatedAtMillis, Date.now()),
  };
}

export function parseBackup(
  rawText: string,
): { ok: true; backup: OneFamilyBackup } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  if (!isRecord(parsed) || parsed.app !== "one-family-web") {
    return { ok: false, error: "This is not a One Family web backup." };
  }
  if (parsed.version !== 1) {
    return { ok: false, error: `Unsupported backup version: ${String(parsed.version)}.` };
  }
  const preferences = isRecord(parsed.preferences) ? parsed.preferences : {};
  const learnedRules = Array.isArray(parsed.learnedRules)
    ? parsed.learnedRules
        .map(readLearnedRule)
        .filter((rule): rule is LearnedMerchantRule => rule !== null)
    : [];

  return {
    ok: true,
    backup: {
      app: "one-family-web",
      version: 1,
      exportedAtMillis: readNumber(parsed.exportedAtMillis, Date.now()),
      currencySymbol: readString(parsed.currencySymbol, "₹").slice(0, 10),
      preferences: {
        wallpaper: readWallpaper(preferences.wallpaper),
        notifications: readNotifications(preferences.notifications),
        expertModeEnabled: readBoolean(preferences.expertModeEnabled, false),
        crashReportingEnabled: readBoolean(preferences.crashReportingEnabled, true),
        selfTransfersAutoExcluded: readBoolean(preferences.selfTransfersAutoExcluded, true),
      },
      learnedRules,
    },
  };
}
