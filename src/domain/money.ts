/** Currency formatting matching the Android app (Indian digit grouping). */

const enIN = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0, minimumFractionDigits: 0 });
const enIN2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 0 });

export function formatCurrency(amount: number, symbol = "₹"): string {
  if (!Number.isFinite(amount)) return `${symbol}0`;
  const isWhole = Math.abs(amount % 1) < 1e-9;
  return `${symbol}${(isWhole ? enIN : enIN2).format(amount)}`;
}

export function formatCompactCurrency(amount: number, symbol = "₹"): string {
  if (amount >= 100000) return `${symbol}${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `${symbol}${(amount / 1000).toFixed(1)}k`;
  if (amount > 0) return `${symbol}${Math.round(amount)}`;
  return `${symbol}0`;
}

export interface CurrencyOption {
  symbol: string;
  code: string;
  displayName: string;
}

export const FAMILY_CURRENCY_OPTIONS: readonly CurrencyOption[] = [
  { symbol: "₹", code: "INR", displayName: "Indian Rupee (₹)" },
  { symbol: "$", code: "USD", displayName: "US Dollar ($)" },
  { symbol: "€", code: "EUR", displayName: "Euro (€)" },
  { symbol: "£", code: "GBP", displayName: "British Pound (£)" },
  { symbol: "AED", code: "AED", displayName: "UAE Dirham (AED)" },
  { symbol: "S$", code: "SGD", displayName: "Singapore Dollar (S$)" },
  { symbol: "¥", code: "JPY", displayName: "Japanese Yen (¥)" },
  { symbol: "C$", code: "CAD", displayName: "Canadian Dollar (C$)" },
  { symbol: "A$", code: "AUD", displayName: "Australian Dollar (A$)" },
];

export function currencyBySymbol(symbol: string): CurrencyOption {
  return FAMILY_CURRENCY_OPTIONS.find((option) => option.symbol === symbol) ?? FAMILY_CURRENCY_OPTIONS[0];
}
