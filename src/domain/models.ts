/**
 * Core domain types, mirroring the Firestore documents used by the Android app.
 * Field names match the Android data classes exactly so both clients can share
 * the same database.
 */

export type TransactionType = "EXPENSE" | "INCOME";
export type TransactionVisibility = "SHARED" | "PERSONAL";
export type PaymentMode = "UPI" | "BANK" | "CARD" | "WALLET" | "CASH";

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  activeHouseholdId: string;
  personalMonthlyBudget: number;
  currencySymbol: string;
  createdAtMillis: number | null;
  updatedAtMillis: number | null;
}

export interface ExpenseTransaction {
  id: string;
  userId: string;
  userName: string;
  householdId: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: string;
  accountName: string;
  paymentMode: PaymentMode;
  tags: string[];
  notes: string;
  visibility: TransactionVisibility;
  smsSignature: string;
  linkedSmsSignatures: string[];
  /** Raw SMS that created the entry (Android raw SMS tracking). */
  rawSmsSender: string;
  rawSmsBody: string;
  rawSmsReceivedAtMillis: number;
  /** Encoded raw SMS payloads merged into this entry. */
  linkedRawSmsMessages: string[];
  referenceNumber: string;
  isExcludedFromExpense: boolean;
  refundedAmount: number;
  linkedRefundIds: string[];
  refundOfTransactionId: string;
  transactionDateMillis: number;
  memberUids: string[];
  createdAtMillis: number | null;
  updatedAtMillis: number | null;
}

export function effectiveExpenseAmount(tx: ExpenseTransaction): number {
  if (tx.type === "INCOME") return Math.max(tx.amount, 0);
  return Math.max(tx.amount - Math.max(tx.refundedAmount, 0), 0);
}

export function hasLinkedRefund(tx: ExpenseTransaction): boolean {
  return tx.refundedAmount > 0.005 || tx.linkedRefundIds.length > 0;
}

export function isLinkedRefundCredit(tx: ExpenseTransaction): boolean {
  return tx.refundOfTransactionId.trim().length > 0;
}

export function hasLinkedDuplicate(tx: ExpenseTransaction): boolean {
  return (
    tx.linkedSmsSignatures.length > 0 ||
    (tx.linkedRawSmsMessages ?? []).length > 0 ||
    tx.tags.some((tag) => tag.toLowerCase() === "linked-duplicate") ||
    tx.notes.toLowerCase().includes("[linked duplicate:")
  );
}

export interface CategoryBudget {
  id: string;
  userId: string;
  householdId: string;
  category: string;
  monthlyLimit: number;
  alertThresholdPercent: number;
  memberUids: string[];
  createdAtMillis: number | null;
  updatedAtMillis: number | null;
}

export interface FinancialAccount {
  id: string;
  userId: string;
  name: string;
  bankName: string;
  accountType: string; // BANK | DEBIT_CARD | CREDIT_CARD | WALLET | CASH (UPI normalized to BANK)
  lastFourDigits: string;
  balance: number;
  creditLimit: number;
  linkedBankAccountId: string;
  linkedBankAccountName: string;
  monthlySpendLimit: number;
  billingCycleDay: number;
  spendLimitPeriod: string; // MONTHLY | WEEKLY | QUARTERLY | YEARLY | CUSTOM
  spendLimitStartMillis: number;
  spendLimitEndMillis: number;
  alertThresholdPercent: number;
  isHidden: boolean;
  isSharedVisible: boolean;
  /** Latest balance SMS linked to this account (Android raw SMS tracking). */
  lastBalanceSmsSender: string;
  lastBalanceSmsBody: string;
  lastBalanceSmsReceivedAtMillis: number;
  /** Encoded balance SMS entries, newest first, max 3. */
  recentBalanceSmsEntries: string[];
  createdAtMillis: number | null;
  updatedAtMillis: number | null;
}

/** Raw SMS document kept under users/{uid}/raw_sms or households/{id}/raw_sms. */
export type RawSmsCategory = "TRANSACTION" | "BALANCE" | "OTHER";

export interface RawSmsMessage {
  id: string;
  userId: string;
  userName: string;
  householdId: string;
  smsSignature: string;
  sender: string;
  body: string;
  receivedAtMillis: number;
  linkedTransactionId: string;
  smsCategory: RawSmsCategory;
  bankName: string;
  visibility: TransactionVisibility;
  memberUids: string[];
  createdAtMillis: number | null;
  updatedAtMillis: number | null;
}

export interface Household {
  id: string;
  name: string;
  ownerUid: string;
  joinCode: string;
  memberUids: string[];
  memberNames: Record<string, string>;
  memberEmails: Record<string, string>;
  invitedEmails: string[];
  monthlyBudgetLimit: number;
  currencySymbol: string;
  createdAtMillis: number | null;
  updatedAtMillis: number | null;
}

export interface HouseholdCodeIndex {
  id: string;
  joinCode: string;
  householdId: string;
  householdName: string;
  ownerUid: string;
  createdAtMillis: number | null;
  updatedAtMillis: number | null;
}

export interface BillReminder {
  id: string;
  title: string;
  amount: number;
  dueDayOfMonth: number;
  category: string;
  accountName: string;
  isPaidCurrentCycle: boolean;
}
