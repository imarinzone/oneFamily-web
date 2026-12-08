/** Category taxonomy and normalization, ported from the Android app. */

export const INCOME_CATEGORIES: readonly string[] = ["Salary & Income", "Cashback", "Refund"];

export const EXPENSE_ONLY_CATEGORIES: readonly string[] = [
  "Groceries",
  "Food & Dining",
  "Rent & Housing",
  "Bills & Utilities",
  "Fuel & Travel",
  "Shopping",
  "Health & Fitness",
  "Entertainment",
  "Investments",
  "Self Transfer",
  "Unknown",
];

export const ALL_CATEGORIES: readonly string[] = [
  "Groceries",
  "Food & Dining",
  "Rent & Housing",
  "Bills & Utilities",
  "Fuel & Travel",
  "Shopping",
  "Health & Fitness",
  "Entertainment",
  "Investments",
  "Self Transfer",
  "Salary & Income",
  "Cashback",
  "Refund",
  "Unknown",
];

export interface CustomCategory {
  name: string;
  emoji: string;
}

/** Base categories plus the user's custom ones (case-insensitive, no duplicates). */
export function mergeCategories(custom: readonly CustomCategory[]): string[] {
  const seen = new Set(ALL_CATEGORIES.map((category) => category.toLowerCase()));
  const merged = [...ALL_CATEGORIES];
  for (const row of custom) {
    const name = row.name.trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    merged.push(name);
  }
  return merged;
}

const NORMALIZATION_ALIASES: Record<string, string> = {
  general: "Unknown",
  unknown: "Unknown",
  uncategorized: "Unknown",
  other: "Unknown",
  misc: "Unknown",
  miscellaneous: "Unknown",
  salary: "Salary & Income",
  "salary & income": "Salary & Income",
  payroll: "Salary & Income",
  income: "Salary & Income",
  "other income": "Salary & Income",
  interest: "Salary & Income",
  dividend: "Salary & Income",
  cashback: "Cashback",
  "cash back": "Cashback",
  reward: "Cashback",
  rewards: "Cashback",
  refund: "Refund",
  refunded: "Refund",
  return: "Refund",
  "return credit": "Refund",
  reversal: "Refund",
  chargeback: "Refund",
  "self transfer": "Self Transfer",
  "self-transfer": "Self Transfer",
  "self trf": "Self Transfer",
  "own account": "Self Transfer",
  "own account transfer": "Self Transfer",
  "internal transfer": "Self Transfer",
  utilities: "Bills & Utilities",
  bills: "Bills & Utilities",
  "bills & utilities": "Bills & Utilities",
  transportation: "Fuel & Travel",
  transport: "Fuel & Travel",
  fuel: "Fuel & Travel",
  travel: "Fuel & Travel",
  "fuel & travel": "Fuel & Travel",
  "health & medical": "Health & Fitness",
  medical: "Health & Fitness",
  health: "Health & Fitness",
  fitness: "Health & Fitness",
  "health & fitness": "Health & Fitness",
  food: "Food & Dining",
  dining: "Food & Dining",
  "food & dining": "Food & Dining",
  rent: "Rent & Housing",
  housing: "Rent & Housing",
  "rent & housing": "Rent & Housing",
  groceries: "Groceries",
  grocery: "Groceries",
  shopping: "Shopping",
  entertainment: "Entertainment",
  investment: "Investments",
  investments: "Investments",
};

export function normalizeCategory(raw: string): string {
  const cleaned = raw.trim().slice(0, 60);
  if (!cleaned) return "Unknown";
  const alias = NORMALIZATION_ALIASES[cleaned.toLowerCase()];
  if (alias) return alias;
  return ALL_CATEGORIES.find((category) => category.toLowerCase() === cleaned.toLowerCase()) ?? cleaned;
}

export function isIncomeCategory(category: string): boolean {
  const normalized = normalizeCategory(category);
  return INCOME_CATEGORIES.some((income) => income.toLowerCase() === normalized.toLowerCase());
}

export function isSelfTransferCategory(category: string): boolean {
  return normalizeCategory(category).toLowerCase() === "self transfer";
}

/** Distinct accent color per category, matching the Android palette. */
export function categoryAccentColor(category: string): string {
  const lower = category.trim().toLowerCase();
  if (!lower || lower === "unknown" || lower === "general" || lower === "uncategorized") return "#64748B";
  if (lower.includes("grocer")) return "#06D6A0";
  if (lower.includes("food") || lower.includes("dining")) return "#FF5A5F";
  if (lower.includes("rent") || lower.includes("housing")) return "#8338EC";
  if (lower.includes("bill") || lower.includes("util")) return "#FFB703";
  if (lower.includes("fuel") || lower.includes("travel") || lower.includes("transport")) return "#118AB2";
  if (lower.includes("shop")) return "#EC4899";
  if (lower.includes("health") || lower.includes("medical") || lower.includes("fitness")) return "#10B981";
  if (lower.includes("entertain")) return "#F97316";
  if (lower.includes("invest")) return "#2563EB";
  if (lower.includes("self transfer") || lower.includes("self-transfer") || lower === "transfer") return "#6366F1";
  if (lower.includes("refund") || lower.includes("reversal")) return "#06B6D4";
  if (lower.includes("cashback") || lower.includes("cash back")) return "#0D9488";
  if (lower === "income") return "#10B981";
  if (lower.includes("salary") || lower.includes("income")) return "#16A34A";
  return "#0EA5E9";
}

/** Material Symbols icon name for a category. */
export function categoryIconName(category: string): string {
  const lower = category.trim().toLowerCase();
  if (!lower || lower === "unknown" || lower === "general" || lower === "uncategorized") return "help";
  if (lower.includes("grocer")) return "grocery";
  if (lower.includes("food") || lower.includes("dining")) return "fastfood";
  if (lower.includes("rent") || lower.includes("housing")) return "home";
  if (lower.includes("bill") || lower.includes("util")) return "electric_bolt";
  if (lower.includes("fuel") || lower.includes("travel") || lower.includes("transport")) return "directions_car";
  if (lower.includes("shop")) return "shopping_bag";
  if (lower.includes("health") || lower.includes("medical") || lower.includes("fitness")) return "medical_services";
  if (lower.includes("entertain")) return "movie";
  if (lower.includes("invest")) return "trending_up";
  if (lower.includes("self transfer") || lower.includes("self-transfer") || lower === "transfer") return "swap_vert";
  if (lower.includes("refund") || lower.includes("reversal")) return "refresh";
  if (lower.includes("cashback") || lower.includes("cash back")) return "redeem";
  if (lower === "income") return "account_balance_wallet";
  if (lower.includes("salary") || lower.includes("income")) return "payments";
  return "category";
}
