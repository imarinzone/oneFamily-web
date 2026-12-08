import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark" | "amoled";

interface ThemeState {
  mode: ThemeMode;
  amoled: boolean;
  setMode: (mode: ThemeMode) => void;
  setAmoled: (amoled: boolean) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      mode: "system",
      amoled: false,
      setMode: (mode) => set({ mode }),
      setAmoled: (amoled) => set({ amoled }),
    }),
    { name: "one-family.theme" },
  ),
);

export function resolveTheme(
  mode: ThemeMode,
  amoled: boolean,
  prefersDark: boolean,
): ResolvedTheme {
  const isDark = mode === "dark" || (mode === "system" && prefersDark);
  if (!isDark) return "light";
  return amoled ? "amoled" : "dark";
}

function applyResolvedTheme(theme: ResolvedTheme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "light" ? "#FAF8F2" : "#11130F");
  }
}

/** Keeps the document theme in sync with the stored preference and OS setting. */
export function useApplyTheme() {
  const mode = useThemeStore((state) => state.mode);
  const amoled = useThemeStore((state) => state.amoled);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => applyResolvedTheme(resolveTheme(mode, amoled, media.matches));
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [mode, amoled]);
}

/** Quick header toggle: flips between light and dark, dropping "system". */
export function useToggleTheme() {
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = mode === "dark" || (mode === "system" && prefersDark);
  return () => setMode(isDark ? "light" : "dark");
}
