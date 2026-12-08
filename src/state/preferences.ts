import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_WALLPAPER_SETTINGS,
  type NotificationPreferences,
  type WallpaperSettings,
} from "@/domain/settings";
import type { BillReminder } from "@/domain/models";
import type { CustomCategory } from "@/domain/categories";

/**
 * Device-level preferences (the web equivalent of Android's SharedPreferences):
 * they stay in this browser, while ledger data lives in IndexedDB/Firestore.
 */
interface PreferencesState {
  wallpaper: WallpaperSettings;
  notifications: NotificationPreferences;
  expertModeEnabled: boolean;
  crashReportingEnabled: boolean;
  selfTransfersAutoExcluded: boolean;
  billReminders: BillReminder[];
  customCategories: CustomCategory[];
  onboardingDismissed: boolean;
  setWallpaper: (patch: Partial<WallpaperSettings>) => void;
  setNotifications: (patch: Partial<NotificationPreferences>) => void;
  setExpertModeEnabled: (enabled: boolean) => void;
  setCrashReportingEnabled: (enabled: boolean) => void;
  setSelfTransfersAutoExcluded: (excluded: boolean) => void;
  addBillReminder: (reminder: BillReminder) => void;
  removeBillReminder: (id: string) => void;
  addCustomCategory: (category: CustomCategory) => void;
  removeCustomCategory: (name: string) => void;
  setOnboardingDismissed: (dismissed: boolean) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      wallpaper: DEFAULT_WALLPAPER_SETTINGS,
      notifications: DEFAULT_NOTIFICATION_PREFERENCES,
      expertModeEnabled: false,
      crashReportingEnabled: true,
      selfTransfersAutoExcluded: true,
      billReminders: [],
      customCategories: [],
      onboardingDismissed: false,
      setWallpaper: (patch) =>
        set((state) => ({ wallpaper: { ...state.wallpaper, ...patch } })),
      setNotifications: (patch) =>
        set((state) => ({ notifications: { ...state.notifications, ...patch } })),
      setExpertModeEnabled: (expertModeEnabled) => set({ expertModeEnabled }),
      setCrashReportingEnabled: (crashReportingEnabled) => set({ crashReportingEnabled }),
      setSelfTransfersAutoExcluded: (selfTransfersAutoExcluded) =>
        set({ selfTransfersAutoExcluded }),
      addBillReminder: (reminder) =>
        set((state) => ({
          billReminders: [
            ...state.billReminders.filter((row) => row.id !== reminder.id),
            reminder,
          ].slice(0, 30),
        })),
      removeBillReminder: (id) =>
        set((state) => ({
          billReminders: state.billReminders.filter((reminder) => reminder.id !== id),
        })),
      addCustomCategory: (category) =>
        set((state) => {
          const name = category.name.trim().slice(0, 40);
          if (!name) return state;
          const emoji = category.emoji.trim().slice(0, 8);
          const others = state.customCategories.filter(
            (row) => row.name.toLowerCase() !== name.toLowerCase(),
          );
          return { customCategories: [...others, { name, emoji }].slice(0, 30) };
        }),
      removeCustomCategory: (name) =>
        set((state) => ({
          customCategories: state.customCategories.filter(
            (row) => row.name.toLowerCase() !== name.trim().toLowerCase(),
          ),
        })),
      setOnboardingDismissed: (onboardingDismissed) => set({ onboardingDismissed }),
    }),
    { name: "one-family.preferences", version: 1 },
  ),
);
