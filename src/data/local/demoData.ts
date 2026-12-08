import { db, type LocalUserRecord } from "@/data/db";
import { setActiveLocalUserId } from "@/data/local/localAuth";
import {
  createDefaultCashAccount,
  ensureDefaultData,
  getHousehold,
  saveHousehold,
} from "@/data/local/localRepository";
import type { ExpenseTransaction, PaymentMode } from "@/domain/models";

export const DEMO_USERNAME = "demo";
export const DEMO_PASSWORD = "demo1234";

const DEMO_EMAIL = "demo@onefamily.app";
const DEMO_DISPLAY_NAME = "Demo Family";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function hashDemoPassword(password: string, salt: Uint8Array): Promise<string> {
  const buffer = new ArrayBuffer(salt.byteLength);
  new Uint8Array(buffer).set(salt);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: buffer, iterations: 150_000, hash: "SHA-256" },
    keyMaterial,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

function dateInMonth(monthOffset: number, day: number, hour = 12): number {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() + monthOffset, day, hour, 0, 0, 0);
  // Clamp to the month's real length (e.g. day 31 in a 30-day month).
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(date.getDate(), lastDay));
  return date.getTime();
}

interface DemoTransaction {
  title: string;
  amount: number;
  category: string;
  account: string;
  mode: PaymentMode;
  monthOffset: number;
  day: number;
  type?: "EXPENSE" | "INCOME";
  visibility?: "SHARED" | "PERSONAL";
  excluded?: boolean;
  refunded?: number;
}

const DEMO_TRANSACTIONS: DemoTransaction[] = [
  { title: "Monthly Salary", amount: 85000, category: "Salary & Income", account: "HDFC Savings", mode: "BANK", monthOffset: 0, day: 1, type: "INCOME" },
  { title: "BigBasket", amount: 2340, category: "Groceries", account: "HDFC Savings", mode: "UPI", monthOffset: 0, day: 3 },
  { title: "Swiggy Dinner", amount: 640, category: "Food & Dining", account: "ICICI Credit Card", mode: "CARD", monthOffset: 0, day: 4 },
  { title: "Uber to Office", amount: 210, category: "Fuel & Travel", account: "Paytm Wallet", mode: "WALLET", monthOffset: 0, day: 5 },
  { title: "Amazon Order", amount: 1899, category: "Shopping", account: "ICICI Credit Card", mode: "CARD", monthOffset: 0, day: 6 },
  { title: "Electricity Bill", amount: 1450, category: "Bills & Utilities", account: "HDFC Savings", mode: "BANK", monthOffset: 0, day: 8 },
  { title: "Apollo Pharmacy", amount: 380, category: "Health & Fitness", account: "HDFC Savings", mode: "UPI", monthOffset: 0, day: 9 },
  { title: "Netflix", amount: 649, category: "Entertainment", account: "ICICI Credit Card", mode: "CARD", monthOffset: 0, day: 10 },
  { title: "Indian Oil Fuel", amount: 2000, category: "Fuel & Travel", account: "ICICI Credit Card", mode: "CARD", monthOffset: 0, day: 11 },
  { title: "Rent Transfer", amount: 18000, category: "Rent & Housing", account: "HDFC Savings", mode: "BANK", monthOffset: 0, day: 12, excluded: true },
  { title: "Cashback Reward", amount: 250, category: "Cashback", account: "HDFC Savings", mode: "BANK", monthOffset: 0, day: 13, type: "INCOME" },
  { title: "Grocery Store", amount: 1150, category: "Groceries", account: "Cash Wallet", mode: "CASH", monthOffset: 0, day: 14 },
  { title: "Gym Membership", amount: 1500, category: "Health & Fitness", account: "HDFC Savings", mode: "UPI", monthOffset: 0, day: 15, visibility: "PERSONAL" },

  { title: "Monthly Salary", amount: 85000, category: "Salary & Income", account: "HDFC Savings", mode: "BANK", monthOffset: -1, day: 1, type: "INCOME" },
  { title: "Reliance Fresh", amount: 3210, category: "Groceries", account: "HDFC Savings", mode: "UPI", monthOffset: -1, day: 5 },
  { title: "Zomato", amount: 890, category: "Food & Dining", account: "ICICI Credit Card", mode: "CARD", monthOffset: -1, day: 7 },
  { title: "Metro Card Recharge", amount: 500, category: "Fuel & Travel", account: "Paytm Wallet", mode: "WALLET", monthOffset: -1, day: 9 },
  { title: "Myntra Sale", amount: 2450, category: "Shopping", account: "ICICI Credit Card", mode: "CARD", monthOffset: -1, day: 12, refunded: 450 },
  { title: "Water Bill", amount: 380, category: "Bills & Utilities", account: "HDFC Savings", mode: "BANK", monthOffset: -1, day: 14 },
  { title: "BookMyShow", amount: 720, category: "Entertainment", account: "ICICI Credit Card", mode: "CARD", monthOffset: -1, day: 18 },
  { title: "Mutual Fund SIP", amount: 10000, category: "Investments", account: "HDFC Savings", mode: "BANK", monthOffset: -1, day: 20, excluded: true },
  { title: "Petrol", amount: 1800, category: "Fuel & Travel", account: "ICICI Credit Card", mode: "CARD", monthOffset: -1, day: 22 },

  { title: "Monthly Salary", amount: 85000, category: "Salary & Income", account: "HDFC Savings", mode: "BANK", monthOffset: -2, day: 1, type: "INCOME" },
  { title: "DMart Groceries", amount: 4560, category: "Groceries", account: "HDFC Savings", mode: "UPI", monthOffset: -2, day: 6 },
  { title: "Restaurant Dinner", amount: 1320, category: "Food & Dining", account: "ICICI Credit Card", mode: "CARD", monthOffset: -2, day: 10 },
  { title: "Broadband Bill", amount: 999, category: "Bills & Utilities", account: "HDFC Savings", mode: "BANK", monthOffset: -2, day: 15 },
  { title: "Doctor Visit", amount: 700, category: "Health & Fitness", account: "Cash Wallet", mode: "CASH", monthOffset: -2, day: 19 },
  { title: "Sneakers", amount: 3499, category: "Shopping", account: "ICICI Credit Card", mode: "CARD", monthOffset: -2, day: 24 },
];

/**
 * Creates (once) a local demo account filled with realistic sample data and
 * signs it in. Used by the "Try the demo" button.
 */
export async function enterDemoAccount(): Promise<LocalUserRecord> {
  const existing = await db.users.where("username").equals(DEMO_USERNAME).first();
  if (existing) {
    setActiveLocalUserId(existing.id);
    return existing;
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const user: LocalUserRecord = {
    id: `local_${crypto.randomUUID()}`,
    username: DEMO_USERNAME,
    email: DEMO_EMAIL,
    displayName: DEMO_DISPLAY_NAME,
    passwordHash: await hashDemoPassword(DEMO_PASSWORD, salt),
    passwordSalt: bytesToBase64(salt),
    createdAtMillis: Date.now(),
  };
  await db.users.add(user);
  await ensureDefaultData(user.id, user.displayName);
  // Replace the single default cash account with the richer demo account set.
  await db.accounts.where("localUserId").equals(user.id).delete();

  // Accounts
  const now = Date.now();
  await db.accounts.bulkPut([
    {
      ...createDefaultCashAccount(user.id),
      name: "HDFC Savings",
      bankName: "HDFC Bank",
      accountType: "BANK",
      lastFourDigits: "4321",
      balance: 42500.75,
    },
    {
      ...createDefaultCashAccount(user.id),
      name: "Cash Wallet",
      accountType: "CASH",
      balance: 1850,
    },
    {
      ...createDefaultCashAccount(user.id),
      name: "ICICI Credit Card",
      bankName: "ICICI Bank",
      accountType: "CREDIT_CARD",
      creditLimit: 150000,
      billingCycleDay: 5,
      monthlySpendLimit: 50000,
      lastFourDigits: "8890",
    },
    {
      ...createDefaultCashAccount(user.id),
      name: "Paytm Wallet",
      accountType: "WALLET",
      balance: 320,
    },
  ]);

  // Household with family members
  const household = await getHousehold(user.id);
  if (household) {
    const priyaUid = "member_priya";
    const arjunUid = "member_arjun";
    await saveHousehold({
      ...household,
      name: "Sharma Family",
      joinCode: "FAM1LY",
      memberUids: [user.id, priyaUid, arjunUid],
      memberNames: {
        [user.id]: DEMO_DISPLAY_NAME,
        [priyaUid]: "Priya Sharma",
        [arjunUid]: "Arjun Sharma",
      },
      monthlyBudgetLimit: 45000,
    });
  }

  // Transactions
  const transactions: Array<ExpenseTransaction & { localUserId: string }> = DEMO_TRANSACTIONS.map(
    (demo, index) => {
      const millis = dateInMonth(demo.monthOffset, demo.day);
      return {
        id: crypto.randomUUID(),
        localUserId: user.id,
        userId: user.id,
        userName: DEMO_DISPLAY_NAME,
        householdId: household?.id ?? "",
        title: demo.title,
        amount: demo.amount,
        type: demo.type ?? "EXPENSE",
        category: demo.category,
        accountName: demo.account,
        paymentMode: demo.mode,
        tags: [],
        notes: "",
        visibility: demo.visibility ?? "SHARED",
        smsSignature: `demo_sms_${index}`,
        linkedSmsSignatures: [],
        rawSmsSender: "",
        rawSmsBody: "",
        rawSmsReceivedAtMillis: 0,
        linkedRawSmsMessages: [],
        referenceNumber: "",
        isExcludedFromExpense: demo.excluded ?? false,
        refundedAmount: demo.refunded ?? 0,
        linkedRefundIds: [],
        refundOfTransactionId: "",
        transactionDateMillis: millis,
        memberUids: [user.id],
        createdAtMillis: millis,
        updatedAtMillis: now,
      };
    },
  );
  await db.transactions.bulkPut(transactions);

  // Category budgets
  await db.budgets.bulkPut(
    [
      { category: "Groceries", monthlyLimit: 8000 },
      { category: "Food & Dining", monthlyLimit: 5000 },
      { category: "Fuel & Travel", monthlyLimit: 3000 },
      { category: "Shopping", monthlyLimit: 4000 },
    ].map((budget) => ({
      id: crypto.randomUUID(),
      localUserId: user.id,
      userId: user.id,
      householdId: household?.id ?? "",
      category: budget.category,
      monthlyLimit: budget.monthlyLimit,
      alertThresholdPercent: 80,
      memberUids: [user.id],
      createdAtMillis: now,
      updatedAtMillis: now,
    })),
  );

  // Learned rules
  await db.learnedRules.bulkPut([
    {
      id: crypto.randomUUID(),
      localUserId: user.id,
      merchantKey: "swiggy",
      matchTokens: ["swiggy"],
      displayName: "Swiggy",
      sampleTitle: "Swiggy Dinner",
      learnedCategory: "Food & Dining",
      autoExclude: false,
      explicitExcludeOverride: false,
      isEnabled: true,
      isUserCreated: false,
      hitCount: 3,
      updatedAtMillis: now,
    },
    {
      id: crypto.randomUUID(),
      localUserId: user.id,
      merchantKey: "netflix",
      matchTokens: ["netflix"],
      displayName: "Netflix",
      sampleTitle: "Netflix",
      learnedCategory: "Entertainment",
      autoExclude: false,
      explicitExcludeOverride: false,
      isEnabled: true,
      isUserCreated: false,
      hitCount: 2,
      updatedAtMillis: now,
    },
  ]);

  setActiveLocalUserId(user.id);
  return user;
}
