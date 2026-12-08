import { create } from "zustand";
import type { CloudUser } from "@/data/firebase/auth";
import type { Unsubscribe } from "@/data/firebase/cloudRepository";
import type {
  CategoryBudget,
  ExpenseTransaction,
  FinancialAccount,
  Household,
  UserProfile,
} from "@/domain/models";

type CloudRepository = {
  ensureUserProfile: (input: {
    uid: string;
    displayName: string;
    email: string;
    photoUrl: string;
  }) => Promise<UserProfile>;
  observeUserProfile: (
    uid: string,
    onData: (profile: UserProfile | null) => void,
    onError?: (error: Error) => void,
  ) => Promise<Unsubscribe>;
  observePersonalExpenses: (
    uid: string,
    onData: (rows: ExpenseTransaction[]) => void,
    onError?: (error: Error) => void,
  ) => Promise<Unsubscribe>;
  observeAccounts: (
    uid: string,
    onData: (rows: FinancialAccount[]) => void,
    onError?: (error: Error) => void,
  ) => Promise<Unsubscribe>;
  observePersonalBudgets: (
    uid: string,
    onData: (rows: CategoryBudget[]) => void,
    onError?: (error: Error) => void,
  ) => Promise<Unsubscribe>;
  observeHousehold: (
    householdId: string,
    onData: (household: Household | null) => void,
    onError?: (error: Error) => void,
  ) => Promise<Unsubscribe>;
  observeSharedExpenses: (
    householdId: string,
    uid: string,
    onData: (rows: ExpenseTransaction[]) => void,
    onError?: (error: Error) => void,
  ) => Promise<Unsubscribe>;
  observeSharedBudgets: (
    householdId: string,
    uid: string,
    onData: (rows: CategoryBudget[]) => void,
    onError?: (error: Error) => void,
  ) => Promise<Unsubscribe>;
  observeHouseholdsInvitedTo: (
    email: string,
    onData: (rows: Household[]) => void,
    onError?: (error: Error) => void,
  ) => Promise<Unsubscribe>;
  describeFirestoreError: (error: unknown) => string;
};

export interface CloudDataState {
  status: "idle" | "loading" | "ready" | "error";
  profile: UserProfile | null;
  household: Household | null;
  pendingInvites: Household[];
  personalExpenses: ExpenseTransaction[];
  sharedExpenses: ExpenseTransaction[];
  accounts: FinancialAccount[];
  personalBudgets: CategoryBudget[];
  sharedBudgets: CategoryBudget[];
  error: string | null;
  start: (user: CloudUser) => Promise<void>;
  stop: () => void;
}

let generation = 0;
const rootUnsubs: Unsubscribe[] = [];
const householdUnsubs: Unsubscribe[] = [];
let subscribedHouseholdId = "";

function release(subscriptions: Unsubscribe[]): void {
  for (const unsubscribe of subscriptions) {
    try {
      unsubscribe();
    } catch {
      // Listener already closed.
    }
  }
  subscriptions.length = 0;
}

function emptyData(): Pick<
  CloudDataState,
  | "profile"
  | "household"
  | "pendingInvites"
  | "personalExpenses"
  | "sharedExpenses"
  | "accounts"
  | "personalBudgets"
  | "sharedBudgets"
  | "error"
> {
  return {
    profile: null,
    household: null,
    pendingInvites: [],
    personalExpenses: [],
    sharedExpenses: [],
    accounts: [],
    personalBudgets: [],
    sharedBudgets: [],
    error: null,
  };
}

export const useCloudDataStore = create<CloudDataState>()((set) => {
  function handleError(repo: CloudRepository, error: Error, current: number): void {
    if (current !== generation) return;
    set({ status: "error", error: repo.describeFirestoreError(error) });
  }

  async function syncHousehold(
    repo: CloudRepository,
    householdId: string,
    uid: string,
    current: number,
  ): Promise<void> {
    if (householdId === subscribedHouseholdId) return;
    release(householdUnsubs);
    subscribedHouseholdId = householdId;

    if (!householdId) {
      if (current === generation) {
        set({ household: null, sharedExpenses: [], sharedBudgets: [] });
      }
      return;
    }

    const onError = (error: Error) => handleError(repo, error, current);
    const householdUnsub = await repo.observeHousehold(
      householdId,
      (household) => {
        if (current === generation) set({ household });
      },
      onError,
    );
    if (current !== generation) {
      householdUnsub();
      return;
    }
    householdUnsubs.push(householdUnsub);

    const [sharedExpensesUnsub, sharedBudgetsUnsub] = await Promise.all([
      repo.observeSharedExpenses(
        householdId,
        uid,
        (rows) => {
          if (current === generation) set({ sharedExpenses: rows });
        },
        onError,
      ),
      repo.observeSharedBudgets(
        householdId,
        uid,
        (rows) => {
          if (current === generation) set({ sharedBudgets: rows });
        },
        onError,
      ),
    ]);
    if (current !== generation) {
      sharedExpensesUnsub();
      sharedBudgetsUnsub();
      return;
    }
    householdUnsubs.push(sharedExpensesUnsub, sharedBudgetsUnsub);
  }

  return {
    status: "idle",
    ...emptyData(),

    start: async (user) => {
      const current = ++generation;
      release(rootUnsubs);
      release(householdUnsubs);
      subscribedHouseholdId = "";
      set({ status: "loading", ...emptyData() });

      const repo = await import("@/data/firebase/cloudRepository");
      if (current !== generation) return;

      try {
        const profile = await repo.ensureUserProfile({
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoUrl: user.photoUrl,
        });
        if (current !== generation) return;
        set({ profile });

        const onError = (error: Error) => handleError(repo, error, current);

        const profileUnsub = await repo.observeUserProfile(
          user.uid,
          (nextProfile) => {
            if (current !== generation) return;
            set({ profile: nextProfile });
            if (nextProfile) {
              void syncHousehold(repo, nextProfile.activeHouseholdId, user.uid, current);
            }
          },
          onError,
        );
        if (current !== generation) {
          profileUnsub();
          return;
        }
        rootUnsubs.push(profileUnsub);

        if (user.email) {
          const invitesUnsub = await repo.observeHouseholdsInvitedTo(
            user.email,
            (rows) => {
              if (current === generation) set({ pendingInvites: rows });
            },
            onError,
          );
          if (current !== generation) {
            invitesUnsub();
            return;
          }
          rootUnsubs.push(invitesUnsub);
        }

        const [expensesUnsub, accountsUnsub, budgetsUnsub] = await Promise.all([
          repo.observePersonalExpenses(
            user.uid,
            (rows) => {
              if (current === generation) set({ personalExpenses: rows });
            },
            onError,
          ),
          repo.observeAccounts(
            user.uid,
            (rows) => {
              if (current === generation) set({ accounts: rows });
            },
            onError,
          ),
          repo.observePersonalBudgets(
            user.uid,
            (rows) => {
              if (current === generation) set({ personalBudgets: rows });
            },
            onError,
          ),
        ]);
        if (current !== generation) {
          expensesUnsub();
          accountsUnsub();
          budgetsUnsub();
          return;
        }
        rootUnsubs.push(expensesUnsub, accountsUnsub, budgetsUnsub);
        set({ status: "ready" });

        if (profile.activeHouseholdId) {
          void syncHousehold(repo, profile.activeHouseholdId, user.uid, current);
        }
      } catch (error) {
        if (current !== generation) return;
        set({
          status: "error",
          error: repo.describeFirestoreError(error),
        });
      }
    },

    stop: () => {
      generation += 1;
      release(rootUnsubs);
      release(householdUnsubs);
      subscribedHouseholdId = "";
      set({ status: "idle", ...emptyData() });
    },
  };
});

/** All expense rows (personal + shared) as one ledger. */
export function selectAllExpenses(state: CloudDataState): ExpenseTransaction[] {
  return [...state.personalExpenses, ...state.sharedExpenses].sort(
    (a, b) => b.transactionDateMillis - a.transactionDateMillis,
  );
}

/** All budget rows (personal + shared) as one list. */
export function selectAllBudgets(state: CloudDataState): CategoryBudget[] {
  return [...state.personalBudgets, ...state.sharedBudgets];
}
