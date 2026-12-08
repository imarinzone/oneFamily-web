export interface SettingsCategoryDef {
  key: string;
  title: string;
  subtitle: string;
  icon: string;
}

export const SETTINGS_CATEGORIES: readonly SettingsCategoryDef[] = [
  {
    key: "account",
    title: "Account",
    subtitle: "Profile, sign out, and account data",
    icon: "account_circle",
  },
  {
    key: "appearance",
    title: "Appearance",
    subtitle: "Theme, colors, and wallpaper",
    icon: "palette",
  },
  {
    key: "family",
    title: "Family & Household",
    subtitle: "Shared ledger, invites, and budgets",
    icon: "family_restroom",
  },
  {
    key: "notifications",
    title: "Notifications",
    subtitle: "Alerts, summary timings, and thresholds",
    icon: "notifications",
  },
  {
    key: "sms-sync",
    title: "SMS Sync",
    subtitle: "Bank & UPI receipts synced from the Android app",
    icon: "sms",
  },
  {
    key: "learned-rules",
    title: "Learned Rules",
    subtitle: "Auto-categorize, self-transfers & refund matching",
    icon: "auto_awesome",
  },
  {
    key: "currency-data",
    title: "Currency & Data",
    subtitle: "Preferred currency, CSV export, and backups",
    icon: "payments",
  },
  {
    key: "advanced",
    title: "Advanced",
    subtitle: "Crash analytics and diagnostics",
    icon: "tune",
  },
];

export function findSettingsCategory(key: string | undefined): SettingsCategoryDef | undefined {
  return SETTINGS_CATEGORIES.find((category) => category.key === key);
}
