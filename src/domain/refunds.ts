import { isIncomeTransaction } from "@/domain/ledger";
import type { ExpenseTransaction } from "@/domain/models";

/**
 * Refund / duplicate linking.
 *
 * Mirrors Android's `linkRefundToExpense` / `unlinkRefundFromExpense` and the
 * candidate ranking used by `LinkDuplicateTransactionDialog`, so both clients
 * produce identical Firestore documents.
 */

const DUPLICATE_LINK_STOP_WORDS = new Set([
  "payment",
  "purchase",
  "transaction",
  "transfer",
  "upi",
  "card",
  "bank",
  "paid",
  "sent",
  "received",
  "the",
  "for",
  "and",
]);

function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Android's `isSameMerchantForDuplicateLink`. */
export function isSameMerchantForLink(a: string, b: string): boolean {
  const normA = normalizeTitle(a);
  const normB = normalizeTitle(b);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  if (normA.length >= 3 && normB.startsWith(`${normA} `)) return true;
  if (normB.length >= 3 && normA.startsWith(`${normB} `)) return true;
  const firstA = normA.split(" ")[0];
  const firstB = normB.split(" ")[0];
  return (
    firstA.length >= 4 &&
    firstA === firstB &&
    !DUPLICATE_LINK_STOP_WORDS.has(firstA)
  );
}

/**
 * Ranks link candidates:
 * 1. Latest transaction from the same merchant.
 * 2. Same merchant and same denomination (newest first).
 * 3. Everything else, newest first.
 */
export function rankLinkCandidates(
  source: ExpenseTransaction,
  transactions: ExpenseTransaction[],
  query = "",
): ExpenseTransaction[] {
  const needle = query.trim().toLowerCase();
  const eligible = transactions
    .filter((tx) => tx.id !== source.id)
    .filter((tx) =>
      needle.length === 0
        ? true
        : tx.title.toLowerCase().includes(needle) ||
          tx.accountName.toLowerCase().includes(needle) ||
          tx.category.toLowerCase().includes(needle) ||
          String(Math.trunc(tx.amount)).includes(needle),
    );
  if (eligible.length === 0) return [];

  const sameMerchant = eligible.filter((tx) =>
    isSameMerchantForLink(tx.title, source.title),
  );
  const latestSameMerchant = sameMerchant.reduce<ExpenseTransaction | null>((best, tx) => {
    if (!best) return tx;
    if (tx.transactionDateMillis !== best.transactionDateMillis) {
      return tx.transactionDateMillis > best.transactionDateMillis ? tx : best;
    }
    const txExact = Math.abs(tx.amount - source.amount) < 0.01;
    const bestExact = Math.abs(best.amount - source.amount) < 0.01;
    if (txExact !== bestExact) return txExact ? tx : best;
    return Math.abs(tx.amount - source.amount) < Math.abs(best.amount - source.amount)
      ? tx
      : best;
  }, null);

  function rank(tx: ExpenseTransaction): number {
    if (latestSameMerchant && tx.id === latestSameMerchant.id) return 0;
    const sameTitle = isSameMerchantForLink(tx.title, source.title);
    const sameAmount = Math.abs(tx.amount - source.amount) < 0.01;
    return sameTitle && sameAmount ? 1 : 2;
  }

  return [...eligible].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      b.transactionDateMillis - a.transactionDateMillis ||
      Math.abs(a.amount - source.amount) - Math.abs(b.amount - source.amount),
  );
}

export type LinkKind = "refund" | "duplicate" | "already-linked";

/** How a selected candidate would be linked, based only on direction and links. */
export function classifyLink(
  source: ExpenseTransaction,
  target: ExpenseTransaction,
): LinkKind {
  const oppositeDirection = isIncomeTransaction(source) !== isIncomeTransaction(target);
  if (!oppositeDirection) return "duplicate";
  const refundTx = isIncomeTransaction(source) ? source : target;
  const expenseTx = isIncomeTransaction(source) ? target : source;
  const alreadyLinked =
    refundTx.refundOfTransactionId.trim().length > 0 ||
    expenseTx.linkedRefundIds.includes(refundTx.id);
  return alreadyLinked ? "already-linked" : "refund";
}

export interface RefundLinkResult {
  original: ExpenseTransaction;
  refund: ExpenseTransaction;
}

/** Android `linkRefundToExpense`: reduce the expense's net spend, mark the credit. */
export function linkRefund(
  refundTx: ExpenseTransaction,
  originalExpense: ExpenseTransaction,
): RefundLinkResult {
  if (refundTx.id === originalExpense.id) {
    throw new Error("Cannot link a transaction to itself.");
  }
  const refundedAmount = Math.min(
    Math.max(originalExpense.refundedAmount + refundTx.amount, 0),
    originalExpense.amount,
  );
  const linkedRefundIds = Array.from(
    new Set([...originalExpense.linkedRefundIds, refundTx.id]),
  ).slice(0, 20);

  const normalizedCategory = refundTx.category.trim().toLowerCase();
  const category =
    normalizedCategory === "unknown" || normalizedCategory === "salary & income"
      ? "Refund"
      : refundTx.category;

  const now = Date.now();
  return {
    original: { ...originalExpense, refundedAmount, linkedRefundIds, updatedAtMillis: now },
    refund: {
      ...refundTx,
      category,
      refundOfTransactionId: originalExpense.id.slice(0, 128),
      isExcludedFromExpense: true,
      updatedAtMillis: now,
    },
  };
}

/** Android `unlinkRefundFromExpense`: restore the expense and re-include the credit. */
export function unlinkRefund(
  refundTx: ExpenseTransaction,
  originalExpense: ExpenseTransaction | null,
): { original: ExpenseTransaction | null; refund: ExpenseTransaction } {
  const original = originalExpense
    ? (() => {
        const linkedRefundIds = originalExpense.linkedRefundIds.filter(
          (id) => id !== refundTx.id,
        );
        const refundedAmount =
          linkedRefundIds.length === 0
            ? 0
            : Math.max(originalExpense.refundedAmount - refundTx.amount, 0);
        return { ...originalExpense, linkedRefundIds, refundedAmount, updatedAtMillis: Date.now() };
      })()
    : null;

  return {
    original,
    refund: {
      ...refundTx,
      refundOfTransactionId: "",
      isExcludedFromExpense: false,
      updatedAtMillis: Date.now(),
    },
  };
}

/** True when this transaction is a refund credit linked to an expense. */
export function findOriginalExpense(
  refundTx: ExpenseTransaction,
  transactions: ExpenseTransaction[],
): ExpenseTransaction | null {
  return (
    transactions.find((tx) => tx.id === refundTx.refundOfTransactionId) ?? null
  );
}
