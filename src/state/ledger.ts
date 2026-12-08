import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useCloudDataStore } from "@/state/cloudData";
import { useSessionStore } from "@/state/session";
import {
  deleteAccount as deleteLocalAccount,
  deleteBudget as deleteLocalBudget,
  deleteHouseholdForUser,
  deleteTransaction as deleteLocalTransaction,
  getHousehold,
  getSettings,
  listAccounts,
  listBudgets,
  listTransactions,
  saveAccount as saveLocalAccount,
  saveBudget as saveLocalBudget,
  saveHousehold as saveLocalHousehold,
  saveTransaction as saveLocalTransaction,
  updateSettings as updateLocalSettings,
} from "@/data/local/localRepository";
import type {
  CategoryBudget,
  ExpenseTransaction,
  FinancialAccount,
  Household,
  PaymentMode,
  UserProfile,
} from "@/domain/models";
import type { AppSettings } from "@/domain/settings";
import { mergeDuplicate } from "@/domain/duplicates";
import {
  findOriginalExpense,
  linkRefund as applyRefundLink,
  unlinkRefund as applyRefundUnlink,
} from "@/domain/refunds";

export interface LedgerSnapshot {
  source: "none" | "local" | "cloud";
  userId: string | null;
  userName: string;
  currencySymbol: string;
  transactions: ExpenseTransaction[];
  accounts: FinancialAccount[];
  budgets: CategoryBudget[];
  household: Household | null;
  profile: UserProfile | null;
  settings: AppSettings | null;
  loading: boolean;
  error: string | null;
}

const EMPTY: LedgerSnapshot = {
  source: "none",
  userId: null,
  userName: "",
  currencySymbol: "₹",
  transactions: [],
  accounts: [],
  budgets: [],
  household: null,
  profile: null,
  settings: null,
  loading: false,
  error: null,
};

/** A single read model over either the local IndexedDB store or Firestore. */
export function useLedger(): LedgerSnapshot {
  const kind = useSessionStore((state) => state.kind);
  const localUser = useSessionStore((state) => state.localUser);
  const cloudUser = useSessionStore((state) => state.cloudUser);

  const cloudStatus = useCloudDataStore((state) => state.status);
  const cloudError = useCloudDataStore((state) => state.error);
  const cloudProfile = useCloudDataStore((state) => state.profile);
  const cloudHousehold = useCloudDataStore((state) => state.household);
  const personalExpenses = useCloudDataStore((state) => state.personalExpenses);
  const sharedExpenses = useCloudDataStore((state) => state.sharedExpenses);
  const cloudAccounts = useCloudDataStore((state) => state.accounts);
  const personalBudgets = useCloudDataStore((state) => state.personalBudgets);
  const sharedBudgets = useCloudDataStore((state) => state.sharedBudgets);

  const localUserId = localUser?.id ?? null;
  const localTransactions = useLiveQuery(
    () => (localUserId ? listTransactions(localUserId) : Promise.resolve([])),
    [localUserId],
    [],
  );
  const localAccounts = useLiveQuery(
    () => (localUserId ? listAccounts(localUserId) : Promise.resolve([])),
    [localUserId],
    [],
  );
  const localBudgets = useLiveQuery(
    () => (localUserId ? listBudgets(localUserId) : Promise.resolve([])),
    [localUserId],
    [],
  );
  const localHousehold = useLiveQuery(
    () => (localUserId ? getHousehold(localUserId) : Promise.resolve(null)),
    [localUserId],
    null,
  );
  const localSettings = useLiveQuery(
    () => (localUserId ? getSettings(localUserId) : Promise.resolve(null)),
    [localUserId],
    null,
  );

  return useMemo(() => {
    if (kind === "cloud" && cloudUser) {
      const transactions = [...personalExpenses, ...sharedExpenses].sort(
        (a, b) => b.transactionDateMillis - a.transactionDateMillis,
      );
      return {
        source: "cloud",
        userId: cloudUser.uid,
        userName: cloudProfile?.displayName || cloudUser.displayName,
        currencySymbol: cloudProfile?.currencySymbol || cloudHousehold?.currencySymbol || "₹",
        transactions,
        accounts: cloudAccounts,
        budgets: [...personalBudgets, ...sharedBudgets],
        household: cloudHousehold,
        profile: cloudProfile,
        settings: null,
        loading: cloudStatus === "loading",
        error: cloudError,
      };
    }
    if (kind === "local" && localUser) {
      return {
        source: "local",
        userId: localUser.id,
        userName: localUser.displayName,
        currencySymbol: localSettings?.currencySymbol ?? "₹",
        transactions: localTransactions,
        accounts: localAccounts,
        budgets: localBudgets,
        household: localHousehold,
        profile: null,
        settings: localSettings,
        loading: false,
        error: null,
      };
    }
    return kind === "loading" ? { ...EMPTY, loading: true } : EMPTY;
  }, [
    kind,
    localUser,
    cloudUser,
    cloudStatus,
    cloudError,
    cloudProfile,
    cloudHousehold,
    personalExpenses,
    sharedExpenses,
    cloudAccounts,
    personalBudgets,
    sharedBudgets,
    localTransactions,
    localAccounts,
    localBudgets,
    localHousehold,
    localSettings,
  ]);
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

export interface TransactionDraft {
  type: "EXPENSE" | "INCOME";
  title: string;
  amount: number;
  category: string;
  accountName: string;
  paymentMode: PaymentMode;
  transactionDateMillis: number;
  notes: string;
  tags: string[];
  isExcludedFromExpense: boolean;
  isShared: boolean;
}

export interface DraftContext {
  userId: string;
  userName: string;
  household: Household | null;
  existing?: ExpenseTransaction;
  id?: string;
}

/** Converts a form draft into a full transaction, preserving SMS/refund fields when editing. */
export function draftToTransaction(draft: TransactionDraft, context: DraftContext): ExpenseTransaction {
  const existing = context.existing;
  const shared = draft.isShared && context.household !== null;
  const memberUids = shared
    ? Array.from(new Set([...(context.household?.memberUids ?? []), context.userId])).slice(0, 20)
    : [context.userId];
  return {
    id: context.id ?? existing?.id ?? crypto.randomUUID(),
    userId: existing?.userId || context.userId,
    userName: context.userName,
    householdId: shared ? (context.household?.id ?? "") : "",
    title: draft.title.trim() || draft.category,
    amount: Math.max(draft.amount, 0),
    type: draft.type,
    category: draft.category,
    accountName: draft.accountName || "Cash",
    paymentMode: draft.paymentMode,
    tags: draft.tags,
    notes: draft.notes,
    visibility: shared ? "SHARED" : "PERSONAL",
    smsSignature: existing?.smsSignature ?? "",
    linkedSmsSignatures: existing?.linkedSmsSignatures ?? [],
    rawSmsSender: existing?.rawSmsSender ?? "",
    rawSmsBody: existing?.rawSmsBody ?? "",
    rawSmsReceivedAtMillis: existing?.rawSmsReceivedAtMillis ?? 0,
    linkedRawSmsMessages: existing?.linkedRawSmsMessages ?? [],
    referenceNumber: existing?.referenceNumber ?? "",
    isExcludedFromExpense: draft.isExcludedFromExpense,
    refundedAmount: existing?.refundedAmount ?? 0,
    linkedRefundIds: existing?.linkedRefundIds ?? [],
    refundOfTransactionId: existing?.refundOfTransactionId ?? "",
    transactionDateMillis: draft.transactionDateMillis,
    memberUids,
    createdAtMillis: existing?.createdAtMillis ?? Date.now(),
    updatedAtMillis: Date.now(),
  };
}

export interface TransactionActions {
  save: (draft: TransactionDraft, existing?: ExpenseTransaction) => Promise<void>;
  remove: (tx: ExpenseTransaction) => Promise<void>;
  linkDuplicate: (primary: ExpenseTransaction, duplicate: ExpenseTransaction) => Promise<void>;
  linkRefund: (
    refundTx: ExpenseTransaction,
    originalExpense: ExpenseTransaction,
  ) => Promise<void>;
  unlinkRefund: (refundTx: ExpenseTransaction) => Promise<void>;
}

export interface AccountActions {
  save: (account: FinancialAccount) => Promise<void>;
  remove: (account: FinancialAccount) => Promise<void>;
}

export function useAccountActions(): AccountActions {
  const kind = useSessionStore((state) => state.kind);
  const localUser = useSessionStore((state) => state.localUser);
  const cloudUser = useSessionStore((state) => state.cloudUser);

  return useMemo(() => {
    const save = async (account: FinancialAccount) => {
      if (kind === "cloud" && cloudUser) {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.saveAccount({ ...account, userId: cloudUser.uid });
      } else if (localUser) {
        await saveLocalAccount({ ...account, localUserId: localUser.id });
      } else {
        throw new Error("Sign in to save accounts.");
      }
    };

    const remove = async (account: FinancialAccount) => {
      if (kind === "cloud" && cloudUser) {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.deleteAccount(account);
      } else if (localUser) {
        await deleteLocalAccount(localUser.id, account.id);
      }
    };

    return { save, remove };
  }, [kind, localUser, cloudUser]);
}

export function createEmptyAccount(
  userId: string,
  overrides: Partial<FinancialAccount> = {},
): FinancialAccount {
  return {
    id: crypto.randomUUID(),
    userId,
    name: "",
    bankName: "",
    accountType: "BANK",
    lastFourDigits: "",
    balance: 0,
    creditLimit: 0,
    linkedBankAccountId: "",
    linkedBankAccountName: "",
    monthlySpendLimit: 0,
    billingCycleDay: 1,
    spendLimitPeriod: "MONTHLY",
    spendLimitStartMillis: 0,
    spendLimitEndMillis: 0,
    alertThresholdPercent: 80,
    isHidden: false,
    isSharedVisible: true,
    lastBalanceSmsSender: "",
    lastBalanceSmsBody: "",
    lastBalanceSmsReceivedAtMillis: 0,
    recentBalanceSmsEntries: [],
    createdAtMillis: Date.now(),
    updatedAtMillis: Date.now(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Budgets
// ---------------------------------------------------------------------------

export interface BudgetActions {
  save: (budget: CategoryBudget) => Promise<void>;
  remove: (budget: CategoryBudget) => Promise<void>;
  setOverallBudget: (amount: number) => Promise<void>;
}

export function useBudgetActions(): BudgetActions {
  const kind = useSessionStore((state) => state.kind);
  const localUser = useSessionStore((state) => state.localUser);
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const ledger = useLedger();

  return useMemo(() => {
    const save = async (budget: CategoryBudget) => {
      if (kind === "cloud" && cloudUser) {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.saveBudget({ ...budget, userId: cloudUser.uid });
      } else if (localUser) {
        await saveLocalBudget({ ...budget, localUserId: localUser.id });
      } else {
        throw new Error("Sign in to save budgets.");
      }
    };

    const remove = async (budget: CategoryBudget) => {
      if (kind === "cloud" && cloudUser) {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.deleteBudget(budget);
      } else if (localUser) {
        await deleteLocalBudget(localUser.id, budget.id);
      }
    };

    const setOverallBudget = async (amount: number) => {
      const clean = Math.max(amount, 0);
      if (kind === "cloud" && cloudUser) {
        const repo = await import("@/data/firebase/cloudRepository");
        if (ledger.household) {
          await repo.updateHouseholdSettings(ledger.household, { monthlyBudgetLimit: clean });
        } else {
          await repo.updateUserProfile(cloudUser.uid, { personalMonthlyBudget: clean });
        }
      } else if (localUser && ledger.household) {
        await saveLocalHousehold({
          ...ledger.household,
          localUserId: localUser.id,
          monthlyBudgetLimit: clean,
        });
      }
    };

    return { save, remove, setOverallBudget };
  }, [kind, localUser, cloudUser, ledger.household]);
}

// ---------------------------------------------------------------------------
// Currency
// ---------------------------------------------------------------------------

/** Updates the preferred currency on the profile/household (cloud) or local settings. */
export function useCurrencyActions(): (symbol: string) => Promise<void> {
  const kind = useSessionStore((state) => state.kind);
  const localUser = useSessionStore((state) => state.localUser);
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const household = useLedger().household;

  return useMemo(
    () => async (symbol: string) => {
      const clean = symbol.trim().slice(0, 10) || "₹";
      if (kind === "cloud" && cloudUser) {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.updateUserProfile(cloudUser.uid, { currencySymbol: clean });
        if (household) {
          await repo.updateHouseholdSettings(household, { currencySymbol: clean });
        }
      } else if (localUser) {
        await updateLocalSettings(localUser.id, { currencySymbol: clean });
        if (household) {
          await saveLocalHousehold({
            ...household,
            localUserId: localUser.id,
            currencySymbol: clean,
          });
        }
      } else {
        throw new Error("Sign in to change the currency.");
      }
    },
    [kind, localUser, cloudUser, household],
  );
}

// ---------------------------------------------------------------------------
// Household
// ---------------------------------------------------------------------------

export interface HouseholdActions {
  create: (input: {
    name: string;
    monthlyBudgetLimit: number;
    currencySymbol: string;
  }) => Promise<void>;
  join: (code: string) => Promise<void>;
  invite: (email: string) => Promise<void>;
  updateSettings: (
    patch: Partial<Pick<Household, "name" | "monthlyBudgetLimit" | "currencySymbol">>,
  ) => Promise<void>;
  leave: () => Promise<void>;
  deleteHousehold: () => Promise<void>;
  addLocalMember: (name: string, email: string) => Promise<void>;
  removeLocalMember: (memberUid: string) => Promise<void>;
  removeMember: (memberUid: string) => Promise<void>;
}

export function useHouseholdActions(): HouseholdActions {
  const kind = useSessionStore((state) => state.kind);
  const localUser = useSessionStore((state) => state.localUser);
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const ledger = useLedger();
  const household = ledger.household;

  return useMemo(() => {
    const requireHousehold = (): Household => {
      if (!household) throw new Error("No household yet.");
      return household;
    };

    return {
      create: async (input) => {
        if (kind === "cloud" && cloudUser) {
          const repo = await import("@/data/firebase/cloudRepository");
          await repo.createHousehold({
            uid: cloudUser.uid,
            displayName: ledger.userName,
            email: cloudUser.email,
            ...input,
          });
        } else if (localUser) {
          if (household) {
            await saveLocalHousehold({
              ...household,
              localUserId: localUser.id,
              ...input,
            });
          } else {
            throw new Error("Local household is missing. Reload the app.");
          }
        }
      },

      join: async (code) => {
        if (kind === "cloud" && cloudUser) {
          const repo = await import("@/data/firebase/cloudRepository");
          await repo.joinHouseholdByCode({
            uid: cloudUser.uid,
            displayName: ledger.userName,
            email: cloudUser.email,
            rawJoinCode: code,
          });
        } else {
          throw new Error("Joining a household needs Firebase sync. Sign in with Google first.");
        }
      },

      invite: async (email) => {
        const target = requireHousehold();
        if (kind === "cloud" && cloudUser) {
          const repo = await import("@/data/firebase/cloudRepository");
          await repo.inviteMemberByEmail(target.id, email);
        } else if (localUser) {
          const cleanEmail = email.trim().toLowerCase();
          if (!cleanEmail.includes("@")) throw new Error("Enter a valid email address.");
          const memberUid = `local_member_${crypto.randomUUID()}`;
          await saveLocalHousehold({
            ...target,
            localUserId: localUser.id,
            invitedEmails: Array.from(new Set([...target.invitedEmails, cleanEmail])).slice(0, 20),
            memberUids: [...target.memberUids, memberUid].slice(0, 20),
            memberNames: {
              ...target.memberNames,
              [memberUid]: cleanEmail.split("@")[0] || "Family Member",
            },
            memberEmails: { ...target.memberEmails, [memberUid]: cleanEmail },
          });
        }
      },

      updateSettings: async (patch) => {
        const target = requireHousehold();
        if (kind === "cloud" && cloudUser) {
          const repo = await import("@/data/firebase/cloudRepository");
          await repo.updateHouseholdSettings(target, patch);
        } else if (localUser) {
          await saveLocalHousehold({ ...target, localUserId: localUser.id, ...patch });
        }
      },

      leave: async () => {
        const target = requireHousehold();
        if (kind === "cloud" && cloudUser) {
          const repo = await import("@/data/firebase/cloudRepository");
          await repo.leaveHousehold(target, cloudUser.uid);
        } else if (localUser) {
          const remaining = target.memberUids.filter((member) => member !== localUser.id);
          if (remaining.length === 0) {
            await deleteHouseholdForUser(localUser.id);
          } else {
            const memberNames = { ...target.memberNames };
            delete memberNames[localUser.id];
            const memberEmails = { ...target.memberEmails };
            const removedEmail = target.memberEmails[localUser.id] ?? "";
            delete memberEmails[localUser.id];
            await saveLocalHousehold({
              ...target,
              localUserId: localUser.id,
              ownerUid: target.ownerUid === localUser.id ? remaining[0] : target.ownerUid,
              memberUids: remaining,
              memberNames,
              memberEmails,
              invitedEmails: removedEmail
                ? target.invitedEmails.filter(
                    (invite) => invite.toLowerCase() !== removedEmail.toLowerCase(),
                  )
                : target.invitedEmails,
            });
          }
        }
      },

      deleteHousehold: async () => {
        const target = requireHousehold();
        if (kind === "cloud" && cloudUser) {
          const repo = await import("@/data/firebase/cloudRepository");
          await repo.deleteHousehold(target, cloudUser.uid);
        } else if (localUser) {
          await deleteHouseholdForUser(localUser.id);
        }
      },

      addLocalMember: async (name, email) => {
        const target = requireHousehold();
        if (!localUser) throw new Error("Sign in first.");
        const memberUid = `local_member_${crypto.randomUUID()}`;
        await saveLocalHousehold({
          ...target,
          localUserId: localUser.id,
          memberUids: [...target.memberUids, memberUid].slice(0, 20),
          memberNames: { ...target.memberNames, [memberUid]: name.trim() || "Family Member" },
          memberEmails: { ...target.memberEmails, [memberUid]: email.trim().toLowerCase() },
        });
      },

      removeLocalMember: async (memberUid) => {
        const target = requireHousehold();
        if (!localUser) throw new Error("Sign in first.");
        if (target.ownerUid !== localUser.id) {
          throw new Error("Only the family owner can remove members.");
        }
        const memberNames = { ...target.memberNames };
        delete memberNames[memberUid];
        const memberEmails = { ...target.memberEmails };
        const removedEmail = target.memberEmails[memberUid] ?? "";
        delete memberEmails[memberUid];
        const remaining = target.memberUids.filter((member) => member !== memberUid);
        await saveLocalHousehold({
          ...target,
          localUserId: localUser.id,
          ownerUid: target.ownerUid === memberUid ? (remaining[0] ?? localUser.id) : target.ownerUid,
          memberUids: remaining,
          memberNames,
          memberEmails,
          invitedEmails: removedEmail
            ? target.invitedEmails.filter(
                (invite) => invite.toLowerCase() !== removedEmail.toLowerCase(),
              )
            : target.invitedEmails,
        });
      },

      removeMember: async (memberUid) => {
        const target = requireHousehold();
        if (kind === "cloud" && cloudUser) {
          const repo = await import("@/data/firebase/cloudRepository");
          await repo.removeHouseholdMember(target, memberUid);
        } else if (localUser) {
          const memberNames = { ...target.memberNames };
          delete memberNames[memberUid];
          const memberEmails = { ...target.memberEmails };
          delete memberEmails[memberUid];
          const remaining = target.memberUids.filter((member) => member !== memberUid);
          await saveLocalHousehold({
            ...target,
            localUserId: localUser.id,
            ownerUid:
              target.ownerUid === memberUid ? (remaining[0] ?? localUser.id) : target.ownerUid,
            memberUids: remaining,
            memberNames,
            memberEmails,
          });
        }
      },
    };
  }, [kind, localUser, cloudUser, household, ledger.userName]);
}

export function useTransactionActions(): TransactionActions {
  const kind = useSessionStore((state) => state.kind);
  const localUser = useSessionStore((state) => state.localUser);
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const ledger = useLedger();

  return useMemo(() => {
    const save = async (draft: TransactionDraft, existing?: ExpenseTransaction) => {
      const userId = kind === "cloud" ? cloudUser?.uid : localUser?.id;
      if (!userId) throw new Error("Sign in to save transactions.");
      const transaction = draftToTransaction(draft, {
        userId,
        userName: ledger.userName || "Family Member",
        household: ledger.household,
        existing,
      });
      if (kind === "cloud") {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.saveTransaction(transaction, existing);
      } else if (localUser) {
        await saveLocalTransaction({ ...transaction, localUserId: localUser.id });
      }
    };

    const remove = async (tx: ExpenseTransaction) => {
      if (kind === "cloud") {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.deleteTransaction(tx);
      } else if (localUser) {
        await deleteLocalTransaction(localUser.id, tx.id);
      }
    };

    const linkDuplicate = async (
      primary: ExpenseTransaction,
      duplicate: ExpenseTransaction,
    ) => {
      const merged = mergeDuplicate(primary, duplicate);
      if (kind === "cloud") {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.saveTransaction(merged, primary);
        await repo.deleteTransaction(duplicate);
      } else if (localUser) {
        await saveLocalTransaction({ ...merged, localUserId: localUser.id });
        await deleteLocalTransaction(localUser.id, duplicate.id);
      }
    };

    const savePair = async (
      updated: ExpenseTransaction,
      previous: ExpenseTransaction,
      extra?: { next: ExpenseTransaction; previousExtra: ExpenseTransaction },
    ) => {
      if (kind === "cloud") {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.saveTransaction(updated, previous);
        if (extra) await repo.saveTransaction(extra.next, extra.previousExtra);
      } else if (localUser) {
        await saveLocalTransaction({ ...updated, localUserId: localUser.id });
        if (extra) {
          await saveLocalTransaction({ ...extra.next, localUserId: localUser.id });
        }
      }
    };

    const linkRefund = async (
      refundTx: ExpenseTransaction,
      originalExpense: ExpenseTransaction,
    ) => {
      const result = applyRefundLink(refundTx, originalExpense);
      await savePair(result.original, originalExpense, {
        next: result.refund,
        previousExtra: refundTx,
      });
    };

    const unlinkRefund = async (refundTx: ExpenseTransaction) => {
      const original = findOriginalExpense(refundTx, ledger.transactions);
      const result = applyRefundUnlink(refundTx, original);
      if (result.original && original) {
        await savePair(result.original, original);
      }
      if (kind === "cloud") {
        const repo = await import("@/data/firebase/cloudRepository");
        await repo.saveTransaction(result.refund, refundTx);
      } else if (localUser) {
        await saveLocalTransaction({ ...result.refund, localUserId: localUser.id });
      }
    };

    return { save, remove, linkDuplicate, linkRefund, unlinkRefund };
  }, [kind, localUser, cloudUser, ledger.userName, ledger.household, ledger.transactions]);
}
