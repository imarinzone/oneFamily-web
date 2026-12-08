import { DEFAULT_AUTO_LEARNING_SETTINGS, type AutoLearningSettings } from "@/domain/rules";

// ---------------------------------------------------------------------------
// Wallpaper
// ---------------------------------------------------------------------------

export const WALLPAPER_STYLES = {
  WHATSAPP_DOODLES: "Finance Doodles",
  FINANCE_ICONS_AND_EMOJIS: "Icons & Emojis",
  MINIMAL_GEOMETRIC: "Minimal Ledger",
} as const;
export type WallpaperPatternStyle = keyof typeof WALLPAPER_STYLES;

export const WALLPAPER_COLOR_ACCENTS = {
  THEME_ADAPTIVE: "Theme Adaptive",
  EMERALD_MINT: "Emerald Mint",
  ROYAL_GOLD: "Royal Gold",
  OCEAN_SLATE: "Ocean Cyan",
  WARM_CORAL: "Warm Coral",
} as const;
export type WallpaperColorAccent = keyof typeof WALLPAPER_COLOR_ACCENTS;

export const WALLPAPER_DENSITIES = {
  COMPACT: "Dense",
  BALANCED: "Balanced",
  AIRY: "Spacious",
} as const;
export type WallpaperDensity = keyof typeof WALLPAPER_DENSITIES;

export const WALLPAPER_DENSITY_MULTIPLIERS: Record<WallpaperDensity, number> = {
  COMPACT: 0.78,
  BALANCED: 1,
  AIRY: 1.32,
};

export interface WallpaperSettings {
  enabled: boolean;
  style: WallpaperPatternStyle;
  colorAccent: WallpaperColorAccent;
  density: WallpaperDensity;
  opacityPercent: number;
}

export const DEFAULT_WALLPAPER_SETTINGS: WallpaperSettings = {
  enabled: true,
  style: "WHATSAPP_DOODLES",
  colorAccent: "THEME_ADAPTIVE",
  density: "BALANCED",
  opacityPercent: 11,
};

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export const NOTIFICATION_SUB_CATEGORIES = {
  EXPENSES: { shortName: "Expenses", description: "Bank & UPI debit alerts" },
  INCOME: { shortName: "Income", description: "Salary, cashback & credit alerts" },
  FAMILY_SYNC: { shortName: "Family Sync", description: "Shared expenses added by family" },
  BUDGET_LIMITS: { shortName: "Budget Alerts", description: "Category & monthly budget warnings" },
  CREDIT_CARD_LIMIT: {
    shortName: "Card Limits",
    description: "Credit card spend limit threshold warnings",
  },
  DAILY_SUMMARY: { shortName: "Daily Summary", description: "Daily total spend recap" },
  WEEKLY_SUMMARY: { shortName: "Weekly Summary", description: "End-of-week spend report" },
  MONTHLY_SUMMARY: {
    shortName: "Monthly Summary",
    description: "End-of-month spend report on the last day",
  },
} as const;
export type NotificationSubCategory = keyof typeof NOTIFICATION_SUB_CATEGORIES;

export const NOTIFICATION_SUB_CATEGORY_ORDER = Object.keys(
  NOTIFICATION_SUB_CATEGORIES,
) as NotificationSubCategory[];

export function isSpendSummaryCategory(category: NotificationSubCategory): boolean {
  return category === "DAILY_SUMMARY" || category === "WEEKLY_SUMMARY" || category === "MONTHLY_SUMMARY";
}

export const WEEKLY_DAY_OPTIONS: ReadonlyArray<{ day: number; short: string; full: string }> = [
  { day: 0, short: "Sun", full: "Sunday" },
  { day: 1, short: "Mon", full: "Monday" },
  { day: 2, short: "Tue", full: "Tuesday" },
  { day: 3, short: "Wed", full: "Wednesday" },
  { day: 4, short: "Thu", full: "Thursday" },
  { day: 5, short: "Fri", full: "Friday" },
  { day: 6, short: "Sat", full: "Saturday" },
];

export interface NotificationPreferences {
  expenseAlertsEnabled: boolean;
  incomeAlertsEnabled: boolean;
  familyTransactionAlertsEnabled: boolean;
  budgetThresholdAlertsEnabled: boolean;
  creditCardLimitAlertsEnabled: boolean;
  creditCardAlertThresholdPercent: number;
  dailySummaryEnabled: boolean;
  weeklySummaryEnabled: boolean;
  monthlySummaryEnabled: boolean;
  dailySummaryHour: number;
  dailySummaryMinute: number;
  weeklySummaryHour: number;
  weeklySummaryMinute: number;
  weeklySummaryDayOfWeek: number;
  monthlySummaryHour: number;
  monthlySummaryMinute: number;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  expenseAlertsEnabled: true,
  incomeAlertsEnabled: true,
  familyTransactionAlertsEnabled: true,
  budgetThresholdAlertsEnabled: true,
  creditCardLimitAlertsEnabled: true,
  creditCardAlertThresholdPercent: 80,
  dailySummaryEnabled: true,
  weeklySummaryEnabled: true,
  monthlySummaryEnabled: true,
  dailySummaryHour: 20,
  dailySummaryMinute: 0,
  weeklySummaryHour: 10,
  weeklySummaryMinute: 0,
  weeklySummaryDayOfWeek: 0,
  monthlySummaryHour: 9,
  monthlySummaryMinute: 0,
};

export function isNotificationSubCategoryEnabled(
  prefs: NotificationPreferences,
  category: NotificationSubCategory,
): boolean {
  switch (category) {
    case "EXPENSES":
      return prefs.expenseAlertsEnabled;
    case "INCOME":
      return prefs.incomeAlertsEnabled;
    case "FAMILY_SYNC":
      return prefs.familyTransactionAlertsEnabled;
    case "BUDGET_LIMITS":
      return prefs.budgetThresholdAlertsEnabled;
    case "CREDIT_CARD_LIMIT":
      return prefs.creditCardLimitAlertsEnabled;
    case "DAILY_SUMMARY":
      return prefs.dailySummaryEnabled;
    case "WEEKLY_SUMMARY":
      return prefs.weeklySummaryEnabled;
    case "MONTHLY_SUMMARY":
      return prefs.monthlySummaryEnabled;
  }
}

export function withNotificationSubCategoryEnabled(
  prefs: NotificationPreferences,
  category: NotificationSubCategory,
  enabled: boolean,
): NotificationPreferences {
  switch (category) {
    case "EXPENSES":
      return { ...prefs, expenseAlertsEnabled: enabled };
    case "INCOME":
      return { ...prefs, incomeAlertsEnabled: enabled };
    case "FAMILY_SYNC":
      return { ...prefs, familyTransactionAlertsEnabled: enabled };
    case "BUDGET_LIMITS":
      return { ...prefs, budgetThresholdAlertsEnabled: enabled };
    case "CREDIT_CARD_LIMIT":
      return { ...prefs, creditCardLimitAlertsEnabled: enabled };
    case "DAILY_SUMMARY":
      return { ...prefs, dailySummaryEnabled: enabled };
    case "WEEKLY_SUMMARY":
      return { ...prefs, weeklySummaryEnabled: enabled };
    case "MONTHLY_SUMMARY":
      return { ...prefs, monthlySummaryEnabled: enabled };
  }
}

export function getSummaryTime(
  prefs: NotificationPreferences,
  category: NotificationSubCategory,
): { hour: number; minute: number } {
  switch (category) {
    case "DAILY_SUMMARY":
      return { hour: prefs.dailySummaryHour, minute: prefs.dailySummaryMinute };
    case "WEEKLY_SUMMARY":
      return { hour: prefs.weeklySummaryHour, minute: prefs.weeklySummaryMinute };
    case "MONTHLY_SUMMARY":
      return { hour: prefs.monthlySummaryHour, minute: prefs.monthlySummaryMinute };
    default:
      return { hour: prefs.dailySummaryHour, minute: prefs.dailySummaryMinute };
  }
}

export function withSummaryTime(
  prefs: NotificationPreferences,
  category: NotificationSubCategory,
  hour: number,
  minute: number,
): NotificationPreferences {
  const h = Math.min(Math.max(hour, 0), 23);
  const m = Math.min(Math.max(minute, 0), 59);
  switch (category) {
    case "DAILY_SUMMARY":
      return { ...prefs, dailySummaryHour: h, dailySummaryMinute: m };
    case "WEEKLY_SUMMARY":
      return { ...prefs, weeklySummaryHour: h, weeklySummaryMinute: m };
    case "MONTHLY_SUMMARY":
      return { ...prefs, monthlySummaryHour: h, monthlySummaryMinute: m };
    default:
      return { ...prefs, dailySummaryHour: h, dailySummaryMinute: m };
  }
}

export function formatClock12Hour(hour: number, minute: number): string {
  const h = Math.min(Math.max(hour, 0), 23);
  const m = Math.min(Math.max(minute, 0), 59);
  const amPm = h >= 12 ? "PM" : "AM";
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${String(hour12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${amPm}`;
}

export function formatSummaryTime(
  prefs: NotificationPreferences,
  category: NotificationSubCategory,
): string {
  const { hour, minute } = getSummaryTime(prefs, category);
  return formatClock12Hour(hour, minute);
}

// ---------------------------------------------------------------------------
// App settings
// ---------------------------------------------------------------------------

export interface AppSettings {
  currencySymbol: string;
  householdFeatureEnabled: boolean;
  wallpaper: WallpaperSettings;
  notifications: NotificationPreferences;
  autoLearning: AutoLearningSettings;
  expertModeEnabled: boolean;
  crashReportingEnabled: boolean;
  selfTransfersAutoExcluded: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  currencySymbol: "₹",
  householdFeatureEnabled: true,
  wallpaper: DEFAULT_WALLPAPER_SETTINGS,
  notifications: DEFAULT_NOTIFICATION_PREFERENCES,
  autoLearning: DEFAULT_AUTO_LEARNING_SETTINGS,
  expertModeEnabled: false,
  crashReportingEnabled: true,
  selfTransfersAutoExcluded: true,
};
