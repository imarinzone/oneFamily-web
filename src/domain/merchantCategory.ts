import { ALL_CATEGORIES, normalizeCategory } from "@/domain/categories";
import type { ExpenseTransaction } from "@/domain/models";

/** Normalizes a merchant title the same way Android does for batch updates. */
export function normalizeMerchantKey(rawTitle: string): string {
  return rawTitle.trim().replace(/\s+/g, " ").toLowerCase();
}

const GENERIC_MERCHANT_KEYS = new Set([
  "unknown",
  "expense",
  "income",
  "transaction",
  ...ALL_CATEGORIES.map((category) => category.toLowerCase()),
]);

/**
 * Older transactions from the same merchant that do not yet use the new
 * category, newest first. Mirrors `MerchantCategoryUpdatePrompt`.
 */
export function findMatchingOlderTransactions(
  allTransactions: ExpenseTransaction[],
  updatedExpense: ExpenseTransaction,
  newCategory: string,
): ExpenseTransaction[] {
  const merchantKey = normalizeMerchantKey(updatedExpense.title);
  if (merchantKey.length < 2 || GENERIC_MERCHANT_KEYS.has(merchantKey)) return [];
  const targetCategory = normalizeCategory(newCategory).toLowerCase();

  return allTransactions
    .filter(
      (tx) =>
        tx.id !== updatedExpense.id &&
        normalizeMerchantKey(tx.title) === merchantKey &&
        tx.transactionDateMillis <= updatedExpense.transactionDateMillis &&
        normalizeCategory(tx.category).toLowerCase() !== targetCategory,
    )
    .sort((a, b) => b.transactionDateMillis - a.transactionDateMillis);
}
