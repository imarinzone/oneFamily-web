import Dexie, { type EntityTable } from "dexie";
import type {
  CategoryBudget,
  ExpenseTransaction,
  FinancialAccount,
  Household,
} from "@/domain/models";
import type { LearnedMerchantRule } from "@/domain/rules";
import type { AppSettings } from "@/domain/settings";

/** An offline account stored only on this device (never synced). */
export interface LocalUserRecord {
  id: string;
  username: string;
  email: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  createdAtMillis: number;
}

export interface LocalTransactionRecord extends ExpenseTransaction {
  localUserId: string;
}

export interface LocalAccountRecord extends FinancialAccount {
  localUserId: string;
}

export interface LocalBudgetRecord extends CategoryBudget {
  localUserId: string;
}

export interface LocalHouseholdRecord extends Household {
  localUserId: string;
}

export interface LocalLearnedRuleRecord extends LearnedMerchantRule {
  localUserId: string;
}

export interface LocalSettingsRecord {
  localUserId: string;
  settings: AppSettings;
}

export const DB_NAME = "one-family";

export const db = new Dexie(DB_NAME) as Dexie & {
  users: EntityTable<LocalUserRecord, "id">;
  transactions: EntityTable<LocalTransactionRecord, "id">;
  accounts: EntityTable<LocalAccountRecord, "id">;
  budgets: EntityTable<LocalBudgetRecord, "id">;
  households: EntityTable<LocalHouseholdRecord, "id">;
  learnedRules: EntityTable<LocalLearnedRuleRecord, "id">;
  settings: EntityTable<LocalSettingsRecord, "localUserId">;
};

db.version(1).stores({
  users: "id, &username",
  transactions: "id, localUserId, transactionDateMillis, category, accountName",
  accounts: "id, localUserId, accountType",
  budgets: "id, localUserId, category",
  households: "id, localUserId",
  learnedRules: "id, localUserId, merchantKey",
  settings: "localUserId",
});
