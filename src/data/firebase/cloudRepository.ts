import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type CollectionReference,
  type DocumentReference,
  type Firestore,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseServices } from "@/data/firebase/config";
import {
  accountPayload,
  categoryBudgetPayload,
  householdCodeIndexPayload,
  householdFromDoc,
  householdPayload,
  userProfileFromDoc,
  userProfilePayload,
  asString,
  categoryBudgetFromDoc,
  financialAccountFromDoc,
  householdCodeIndexFromDoc,
  transactionFromDoc,
  transactionPayload,
  type FirestoreData,
} from "@/data/firebase/converters";
import type {
  CategoryBudget,
  ExpenseTransaction,
  FinancialAccount,
  Household,
  UserProfile,
} from "@/domain/models";

export type { Unsubscribe };

const USERS = "users";
const HOUSEHOLDS = "households";
const HOUSEHOLD_CODES = "household_codes";
const PERSONAL_EXPENSES = "personal_expenses";
const SHARED_EXPENSES = "shared_expenses";
const PERSONAL_BUDGETS = "personal_budgets";
const CATEGORY_BUDGETS = "category_budgets";
const ACCOUNTS = "accounts";

const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateJoinCode(length = 6): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => JOIN_CODE_ALPHABET[byte % JOIN_CODE_ALPHABET.length]).join("");
}

async function db() {
  return (await getFirebaseServices()).db;
}

async function upsertDocument(ref: DocumentReference, payload: FirestoreData): Promise<void> {
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) {
    await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
  } else {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  }
}

function sortByDateDesc(rows: ExpenseTransaction[]): ExpenseTransaction[] {
  return rows.sort((a, b) => b.transactionDateMillis - a.transactionDateMillis);
}

export function describeFirestoreError(error: unknown): string {
  const code = (error as { code?: string }).code ?? "";
  switch (code) {
    case "permission-denied":
      return "Firestore denied this action. Make sure you are signed in to the right account and the household rules allow it.";
    case "unavailable":
      return "You appear to be offline. Changes will sync when the connection returns.";
    case "failed-precondition":
      return "Firestore needs an index for this query, or the database is not configured yet.";
    case "resource-exhausted":
      return "Firestore quota reached. Try again later.";
    case "not-found":
      return "That record no longer exists.";
    default:
      return error instanceof Error ? error.message : "A Firestore error occurred.";
  }
}

// ---------------------------------------------------------------------------
// User profile
// ---------------------------------------------------------------------------

export async function ensureUserProfile(input: {
  uid: string;
  displayName: string;
  email: string;
  photoUrl: string;
}): Promise<UserProfile> {
  const firestore = await db();
  const ref = doc(firestore, USERS, input.uid);
  const snapshot = await getDoc(ref);
  if (snapshot.exists()) return userProfileFromDoc(snapshot.id, snapshot.data());

  const profile: UserProfile = {
    id: input.uid,
    uid: input.uid,
    email: input.email.slice(0, 200),
    displayName: input.displayName.trim().slice(0, 100) || "Family Member",
    photoUrl: input.photoUrl.slice(0, 500),
    activeHouseholdId: "",
    personalMonthlyBudget: 0,
    currencySymbol: "₹",
    createdAtMillis: null,
    updatedAtMillis: null,
  };
  await setDoc(ref, {
    ...userProfilePayload(profile),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return profile;
}

export function observeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError?: (error: Error) => void,
): Promise<Unsubscribe> {
  return db().then((firestore) =>
    onSnapshot(
      doc(firestore, USERS, uid),
      (snapshot) => {
        onData(snapshot.exists() ? userProfileFromDoc(snapshot.id, snapshot.data()) : null);
      },
      onError,
    ),
  );
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | "email"
      | "displayName"
      | "photoUrl"
      | "activeHouseholdId"
      | "personalMonthlyBudget"
      | "currencySymbol"
    >
  >,
): Promise<void> {
  const firestore = await db();
  const payload: FirestoreData = {};
  if (patch.email !== undefined) payload.email = patch.email.slice(0, 200);
  if (patch.displayName !== undefined)
    payload.displayName = patch.displayName.trim().slice(0, 100) || "Family Member";
  if (patch.photoUrl !== undefined) payload.photoUrl = patch.photoUrl.slice(0, 500);
  if (patch.activeHouseholdId !== undefined)
    payload.activeHouseholdId = patch.activeHouseholdId.slice(0, 128);
  if (patch.personalMonthlyBudget !== undefined)
    payload.personalMonthlyBudget = Math.max(patch.personalMonthlyBudget, 0);
  if (patch.currencySymbol !== undefined)
    payload.currencySymbol = patch.currencySymbol.trim().slice(0, 10) || "₹";
  await updateDoc(doc(firestore, USERS, uid), { ...payload, updatedAt: serverTimestamp() });
}

// ---------------------------------------------------------------------------
// Expense listeners
// ---------------------------------------------------------------------------

function subscribeExpenses(
  buildRef: (firestore: Firestore) => CollectionReference,
  onData: (rows: ExpenseTransaction[]) => void,
  onError?: (error: Error) => void,
  memberUid?: string,
): Promise<Unsubscribe> {
  return db().then((firestore) => {
    const base = buildRef(firestore);
    const ref = memberUid ? query(base, where("memberUids", "array-contains", memberUid)) : base;
    return onSnapshot(
      ref,
      (snapshot) => {
        onData(sortByDateDesc(snapshot.docs.map((row) => transactionFromDoc(row.id, row.data()))));
      },
      onError,
    );
  });
}

export function observePersonalExpenses(
  uid: string,
  onData: (rows: ExpenseTransaction[]) => void,
  onError?: (error: Error) => void,
): Promise<Unsubscribe> {
  return subscribeExpenses(
    (firestore) => collection(firestore, USERS, uid, PERSONAL_EXPENSES),
    onData,
    onError,
  );
}

export function observeSharedExpenses(
  householdId: string,
  uid: string,
  onData: (rows: ExpenseTransaction[]) => void,
  onError?: (error: Error) => void,
): Promise<Unsubscribe> {
  return subscribeExpenses(
    (firestore) => collection(firestore, HOUSEHOLDS, householdId, SHARED_EXPENSES),
    onData,
    onError,
    uid,
  );
}

// ---------------------------------------------------------------------------
// Accounts and budgets
// ---------------------------------------------------------------------------

export function observeAccounts(
  uid: string,
  onData: (rows: FinancialAccount[]) => void,
  onError?: (error: Error) => void,
): Promise<Unsubscribe> {
  return db().then((firestore) =>
    onSnapshot(
      collection(firestore, USERS, uid, ACCOUNTS),
      (snapshot) => onData(snapshot.docs.map((row) => financialAccountFromDoc(row.id, row.data()))),
      onError,
    ),
  );
}

export function observePersonalBudgets(
  uid: string,
  onData: (rows: CategoryBudget[]) => void,
  onError?: (error: Error) => void,
): Promise<Unsubscribe> {
  return db().then((firestore) =>
    onSnapshot(
      collection(firestore, USERS, uid, PERSONAL_BUDGETS),
      (snapshot) => onData(snapshot.docs.map((row) => categoryBudgetFromDoc(row.id, row.data()))),
      onError,
    ),
  );
}

export function observeSharedBudgets(
  householdId: string,
  uid: string,
  onData: (rows: CategoryBudget[]) => void,
  onError?: (error: Error) => void,
): Promise<Unsubscribe> {
  return db().then((firestore) =>
    onSnapshot(
      query(
        collection(firestore, HOUSEHOLDS, householdId, CATEGORY_BUDGETS),
        where("memberUids", "array-contains", uid),
      ),
      (snapshot) => onData(snapshot.docs.map((row) => categoryBudgetFromDoc(row.id, row.data()))),
      onError,
    ),
  );
}

// ---------------------------------------------------------------------------
// Households
// ---------------------------------------------------------------------------

export function observeHousehold(
  householdId: string,
  onData: (household: Household | null) => void,
  onError?: (error: Error) => void,
): Promise<Unsubscribe> {
  return db().then((firestore) =>
    onSnapshot(
      doc(firestore, HOUSEHOLDS, householdId),
      (snapshot) => {
        onData(snapshot.exists() ? householdFromDoc(snapshot.id, snapshot.data()) : null);
      },
      onError,
    ),
  );
}

export function observeHouseholdsInvitedTo(
  email: string,
  onData: (rows: Household[]) => void,
  onError?: (error: Error) => void,
): Promise<Unsubscribe> {
  const normalized = email.trim().toLowerCase();
  return db().then((firestore) =>
    onSnapshot(
      query(
        collection(firestore, HOUSEHOLDS),
        where("invitedEmails", "array-contains", normalized),
      ),
      (snapshot) => onData(snapshot.docs.map((row) => householdFromDoc(row.id, row.data()))),
      onError,
    ),
  );
}

export async function createHousehold(input: {
  uid: string;
  displayName: string;
  email: string;
  name: string;
  monthlyBudgetLimit: number;
  currencySymbol: string;
}): Promise<Household> {
  const firestore = await db();
  const joinCode = generateJoinCode();
  const householdRef = doc(collection(firestore, HOUSEHOLDS));
  const codeRef = doc(firestore, HOUSEHOLD_CODES, joinCode);

  const household: Household = {
    id: householdRef.id,
    name: input.name.trim().slice(0, 100) || "Our Family Budget",
    ownerUid: input.uid,
    joinCode,
    memberUids: [input.uid],
    memberNames: { [input.uid]: input.displayName.trim().slice(0, 100) || "Member" },
    memberEmails: { [input.uid]: input.email.trim().toLowerCase().slice(0, 200) },
    invitedEmails: [],
    monthlyBudgetLimit: Math.max(input.monthlyBudgetLimit, 0),
    currencySymbol: input.currencySymbol || "₹",
    createdAtMillis: null,
    updatedAtMillis: null,
  };

  await setDoc(householdRef, {
    ...householdPayload(household),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(codeRef, {
    ...householdCodeIndexPayload({
      id: joinCode,
      joinCode,
      householdId: householdRef.id,
      householdName: household.name,
      ownerUid: input.uid,
      createdAtMillis: null,
      updatedAtMillis: null,
    }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await updateUserProfile(input.uid, { activeHouseholdId: householdRef.id });
  return household;
}

export async function joinHouseholdByCode(input: {
  uid: string;
  displayName: string;
  email: string;
  rawJoinCode: string;
}): Promise<string> {
  const firestore = await db();
  const code = input.rawJoinCode.trim().toUpperCase();
  if (code.length < 4 || code.length > 12) throw new Error("Enter a valid join code.");

  const codeSnapshot = await getDoc(doc(firestore, HOUSEHOLD_CODES, code));
  if (!codeSnapshot.exists()) throw new Error(`No household found with code ${code}.`);
  const index = householdCodeIndexFromDoc(codeSnapshot.id, codeSnapshot.data());

  const householdRef = doc(firestore, HOUSEHOLDS, index.householdId);
  const householdSnapshot = await getDoc(householdRef);
  if (!householdSnapshot.exists()) throw new Error("Household no longer exists.");
  const current = householdFromDoc(householdSnapshot.id, householdSnapshot.data());

  const email = input.email.trim().toLowerCase();
  if (!current.memberUids.includes(input.uid)) {
    await updateDoc(householdRef, {
      memberUids: Array.from(new Set([...current.memberUids, input.uid])).slice(0, 20),
      memberNames: {
        ...current.memberNames,
        [input.uid]: input.displayName.trim().slice(0, 100) || "Family Member",
      },
      memberEmails: { ...current.memberEmails, [input.uid]: email.slice(0, 200) },
      invitedEmails: current.invitedEmails.filter((invite) => invite.toLowerCase() !== email),
      updatedAt: serverTimestamp(),
    });
  }
  await updateUserProfile(input.uid, { activeHouseholdId: index.householdId });
  return index.householdId;
}

export async function inviteMemberByEmail(householdId: string, inviteeEmail: string): Promise<void> {
  const firestore = await db();
  const normalized = inviteeEmail.trim().toLowerCase();
  if (!normalized.includes("@") || normalized.length > 200) {
    throw new Error("Enter a valid email address.");
  }
  const ref = doc(firestore, HOUSEHOLDS, householdId);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) throw new Error("Household no longer exists.");
  const current = householdFromDoc(snapshot.id, snapshot.data());
  await updateDoc(ref, {
    invitedEmails: Array.from(new Set([...current.invitedEmails, normalized])).slice(0, 20),
    updatedAt: serverTimestamp(),
  });
}

/** Owner-only removal of another member; transfers nothing and keeps transactions. */
export async function removeHouseholdMember(
  household: Household,
  memberUid: string,
): Promise<void> {
  const firestore = await db();
  const ref = doc(firestore, HOUSEHOLDS, household.id);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) throw new Error("Household no longer exists.");
  const current = householdFromDoc(snapshot.id, snapshot.data());
  if (memberUid === current.ownerUid) {
    throw new Error("The owner cannot be removed. Transfer ownership or leave instead.");
  }
  const memberUids = current.memberUids.filter((uid) => uid !== memberUid);
  const memberNames = { ...current.memberNames };
  delete memberNames[memberUid];
  const memberEmails = { ...current.memberEmails };
  const removedEmail = current.memberEmails[memberUid] ?? "";
  delete memberEmails[memberUid];
  const invitedEmails = removedEmail
    ? current.invitedEmails.filter(
        (invite) => invite.toLowerCase() !== removedEmail.toLowerCase(),
      )
    : current.invitedEmails;
  await updateDoc(ref, {
    memberUids,
    memberNames,
    memberEmails,
    invitedEmails,
    updatedAt: serverTimestamp(),
  });
}

export async function updateHouseholdSettings(
  household: Household,
  patch: Partial<Pick<Household, "name" | "monthlyBudgetLimit" | "currencySymbol">>,
): Promise<void> {
  const firestore = await db();
  const payload: FirestoreData = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) payload.name = patch.name.trim().slice(0, 100) || "Family Budget";
  if (patch.monthlyBudgetLimit !== undefined)
    payload.monthlyBudgetLimit = Math.max(patch.monthlyBudgetLimit, 0);
  if (patch.currencySymbol !== undefined)
    payload.currencySymbol = patch.currencySymbol.trim().slice(0, 10) || "₹";
  await updateDoc(doc(firestore, HOUSEHOLDS, household.id), payload);
}

// ---------------------------------------------------------------------------
// Writes: transactions, budgets, accounts
// ---------------------------------------------------------------------------

function expenseRef(
  firestore: Awaited<ReturnType<typeof db>>,
  tx: ExpenseTransaction,
): DocumentReference {
  const isShared = tx.visibility === "SHARED" && tx.householdId.trim().length > 0;
  const parent = isShared
    ? collection(firestore, HOUSEHOLDS, tx.householdId, SHARED_EXPENSES)
    : collection(firestore, USERS, tx.userId, PERSONAL_EXPENSES);
  return doc(parent, tx.id);
}

export async function saveTransaction(
  tx: ExpenseTransaction,
  previous?: ExpenseTransaction,
): Promise<void> {
  const firestore = await db();
  // Rules require shared expenses to live under a household and include the
  // author in memberUids. Normalize before writing, like the Android app does.
  const effective: ExpenseTransaction =
    tx.visibility === "SHARED" && tx.householdId.trim()
      ? {
          ...tx,
          memberUids: Array.from(new Set([...tx.memberUids, tx.userId])).slice(0, 20),
        }
      : { ...tx, visibility: "PERSONAL", householdId: "" };
  const target = expenseRef(firestore, effective);
  if (previous) {
    const oldRef = expenseRef(firestore, previous);
    if (oldRef.path !== target.path) {
      await deleteDoc(oldRef);
      await setDoc(target, {
        ...transactionPayload(effective),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
  }
  await upsertDocument(target, transactionPayload(effective));
}

export async function deleteTransaction(tx: ExpenseTransaction): Promise<void> {
  const firestore = await db();
  await deleteDoc(expenseRef(firestore, tx));
}

function budgetRef(
  firestore: Awaited<ReturnType<typeof db>>,
  budget: CategoryBudget,
): DocumentReference {
  const parent =
    budget.householdId.trim().length > 0
      ? collection(firestore, HOUSEHOLDS, budget.householdId, CATEGORY_BUDGETS)
      : collection(firestore, USERS, budget.userId, PERSONAL_BUDGETS);
  return doc(parent, budget.id);
}

export async function saveBudget(
  budget: CategoryBudget,
  previous?: CategoryBudget,
): Promise<void> {
  const firestore = await db();
  const effective: CategoryBudget = budget.householdId.trim()
    ? {
        ...budget,
        memberUids: Array.from(new Set([...budget.memberUids, budget.userId])).slice(0, 20),
      }
    : budget;
  const target = budgetRef(firestore, effective);
  if (previous) {
    const oldRef = budgetRef(firestore, previous);
    if (oldRef.path !== target.path) {
      await deleteDoc(oldRef);
      await setDoc(target, {
        ...categoryBudgetPayload(effective),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
  }
  await upsertDocument(target, categoryBudgetPayload(effective));
}

export async function deleteBudget(budget: CategoryBudget): Promise<void> {
  const firestore = await db();
  await deleteDoc(budgetRef(firestore, budget));
}

export async function saveAccount(account: FinancialAccount): Promise<void> {
  const firestore = await db();
  await upsertDocument(
    doc(firestore, USERS, account.userId, ACCOUNTS, account.id),
    accountPayload(account),
  );
}

export async function deleteAccount(account: FinancialAccount): Promise<void> {
  const firestore = await db();
  await deleteDoc(doc(firestore, USERS, account.userId, ACCOUNTS, account.id));
}

// ---------------------------------------------------------------------------
// Household membership
// ---------------------------------------------------------------------------

/** Removes the signed-in user from a household (rules allow exactly one member removed). */
export async function leaveHousehold(household: Household, uid: string): Promise<void> {
  const firestore = await db();
  const remaining = household.memberUids.filter((member) => member !== uid);
  if (remaining.length === 0) {
    throw new Error("You are the last member. Delete the household instead of leaving it.");
  }
  const memberNames = { ...household.memberNames };
  delete memberNames[uid];
  const memberEmails = { ...household.memberEmails };
  const removedEmail = household.memberEmails[uid] ?? "";
  delete memberEmails[uid];
  const invitedEmails = removedEmail
    ? household.invitedEmails.filter(
        (invite) => invite.toLowerCase() !== removedEmail.toLowerCase(),
      )
    : household.invitedEmails;
  const payload: FirestoreData = {
    memberUids: remaining,
    memberNames,
    memberEmails,
    invitedEmails,
    updatedAt: serverTimestamp(),
  };
  if (household.ownerUid === uid) payload.ownerUid = remaining[0];
  await updateDoc(doc(firestore, HOUSEHOLDS, household.id), payload);
  await updateUserProfile(uid, { activeHouseholdId: "" });
}

/** Deletes a household (only its owner may do this, per the rules). */
export async function deleteHousehold(household: Household, uid: string): Promise<void> {
  const firestore = await db();
  await deleteDoc(doc(firestore, HOUSEHOLDS, household.id));
  await updateUserProfile(uid, { activeHouseholdId: "" });
}

/** Convenience for the household settings page: normalize an email field. */
export function normalizeEmail(value: string): string {
  return asString(value).trim().toLowerCase();
}
