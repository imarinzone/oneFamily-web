/** Family member accent colors, ported from the Android theme. */

export const FAMILY_MEMBER_ACCENT_PALETTE: readonly string[] = [
  "#7C3AED", // Indigo / Violet
  "#E11D48", // Rose Crimson
  "#D97706", // Warm Amber Gold
  "#2563EB", // Royal Blue
  "#C026D3", // Orchid Magenta
  "#EA580C", // Terracotta Orange
];

export const PERSONAL_BADGE_TEAL = "#0D9488";

export function familyMemberAccentColor(
  memberKey: string,
  isCurrentUser: boolean,
  orderedOtherMemberKeys: string[] = [],
): string {
  if (isCurrentUser) return PERSONAL_BADGE_TEAL;
  const cleaned = memberKey.trim();
  if (!cleaned) return FAMILY_MEMBER_ACCENT_PALETTE[0];
  const explicitIndex = orderedOtherMemberKeys.findIndex(
    (key) => key.toLowerCase() === cleaned.toLowerCase(),
  );
  const paletteIndex =
    explicitIndex >= 0
      ? explicitIndex % FAMILY_MEMBER_ACCENT_PALETTE.length
      : Math.abs(hashString(cleaned.toLowerCase())) % FAMILY_MEMBER_ACCENT_PALETTE.length;
  return FAMILY_MEMBER_ACCENT_PALETTE[paletteIndex];
}

function hashString(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(index);
    hash |= 0;
  }
  return hash;
}
