import { useMemo } from "react";
import { mergeCategories } from "@/domain/categories";
import { usePreferencesStore } from "@/state/preferences";

/** Base + custom categories, for pickers and grids. */
export function useCategoryOptions(): string[] {
  const custom = usePreferencesStore((state) => state.customCategories);
  return useMemo(() => mergeCategories(custom), [custom]);
}

/** Emoji for a custom category (empty for built-in ones). */
export function useCategoryEmoji(category: string): string {
  const custom = usePreferencesStore((state) => state.customCategories);
  const match = custom.find(
    (row) => row.name.toLowerCase() === category.trim().toLowerCase(),
  );
  return match?.emoji ?? "";
}
