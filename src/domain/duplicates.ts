import type { ExpenseTransaction } from "@/domain/models";
import { isIncomeTransaction } from "@/domain/ledger";

export interface DuplicateCandidate {
  transaction: ExpenseTransaction;
  amountDiff: number;
  timeDiffMillis: number;
}

const MATCH_WINDOW_MILLIS = 3 * 86_400_000;

/**
 * Ranks likely duplicates of `target` by amount closeness, then time proximity.
 * Only same-direction rows (both expenses or both income) within 2% (min ₹1)
 * and 3 days are considered, mirroring the Android duplicate linker.
 */
export function findDuplicateCandidates(
  transactions: ExpenseTransaction[],
  target: ExpenseTransaction,
): DuplicateCandidate[] {
  const targetIsIncome = isIncomeTransaction(target);
  const tolerance = Math.max(1, target.amount * 0.02);
  return transactions
    .filter((tx) => tx.id !== target.id)
    .filter((tx) => isIncomeTransaction(tx) === targetIsIncome)
    .map((tx) => ({
      transaction: tx,
      amountDiff: Math.abs(tx.amount - target.amount),
      timeDiffMillis: Math.abs(tx.transactionDateMillis - target.transactionDateMillis),
    }))
    .filter((row) => row.amountDiff <= tolerance && row.timeDiffMillis <= MATCH_WINDOW_MILLIS)
    .sort((a, b) => a.amountDiff - b.amountDiff || a.timeDiffMillis - b.timeDiffMillis);
}

/**
 * Merges `duplicate` into `primary`: keeps the primary ledger entry but retains
 * every SMS signature and tag so future scans never re-import the alert.
 */
export function mergeDuplicate(
  primary: ExpenseTransaction,
  duplicate: ExpenseTransaction,
): ExpenseTransaction {
  const linkedSmsSignatures = Array.from(
    new Set(
      [
        primary.smsSignature,
        duplicate.smsSignature,
        ...primary.linkedSmsSignatures,
        ...duplicate.linkedSmsSignatures,
      ].filter((signature) => signature.trim().length > 0),
    ),
  ).slice(0, 20);
  const tags = Array.from(new Set([...primary.tags, ...duplicate.tags, "linked-duplicate"])).slice(
    0,
    10,
  );
  return {
    ...primary,
    linkedSmsSignatures,
    tags,
    refundedAmount: Math.max(primary.refundedAmount, duplicate.refundedAmount),
    updatedAtMillis: Date.now(),
  };
}
