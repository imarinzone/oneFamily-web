import { beforeEach, describe, expect, it } from "vitest";
import {
  clearLocalUserData,
  createEmptyBudget,
  createEmptyTransaction,
  createLearnedRule,
  ensureDefaultData,
  getHousehold,
  getSettings,
  listAccounts,
  listBudgets,
  listLearnedRules,
  listTransactionsForMonth,
  saveAccount,
  saveBudget,
  saveLearnedRule,
  saveTransaction,
  updateSettings,
} from "@/data/local/localRepository";
import { yearMonth } from "@/domain/periods";
import { resetLocalDb } from "@/test/resetLocalDb";

const USER = "local_test_user";

beforeEach(async () => {
  await resetLocalDb();
});

describe("local repository", () => {
  it("provisions defaults once", async () => {
    await ensureDefaultData(USER, "Test User");
    await ensureDefaultData(USER, "Test User");

    expect(await listAccounts(USER)).toHaveLength(1);
    const household = await getHousehold(USER);
    expect(household?.name).toBe("Test User's Household");
    expect(household?.memberUids).toEqual([USER]);
    expect((await getSettings(USER)).currencySymbol).toBe("₹");
  });

  it("round-trips settings patches", async () => {
    await ensureDefaultData(USER, "Test User");
    const updated = await updateSettings(USER, { currencySymbol: "$" });
    expect(updated.currencySymbol).toBe("$");
    expect((await getSettings(USER)).currencySymbol).toBe("$");
  });

  it("saves accounts and budgets", async () => {
    await ensureDefaultData(USER, "Test User");
    const account = (await listAccounts(USER))[0];
    await saveAccount({ ...account, name: "HDFC Savings", balance: 1000 });
    expect((await listAccounts(USER))[0].name).toBe("HDFC Savings");

    const household = await getHousehold(USER);
    await saveBudget(createEmptyBudget(USER, household!.id, { category: "Groceries", monthlyLimit: 5000 }));
    const budgets = await listBudgets(USER);
    expect(budgets).toHaveLength(1);
    expect(budgets[0].monthlyLimit).toBe(5000);
  });

  it("filters transactions by month", async () => {
    await ensureDefaultData(USER, "Test User");
    const january = new Date(2026, 0, 15, 12).getTime();
    const february = new Date(2026, 1, 15, 12).getTime();
    await saveTransaction(createEmptyTransaction(USER, "Test", { title: "Jan", transactionDateMillis: january }));
    await saveTransaction(createEmptyTransaction(USER, "Test", { title: "Feb", transactionDateMillis: february }));

    const januaryRows = await listTransactionsForMonth(USER, yearMonth(2026, 0));
    expect(januaryRows.map((tx) => tx.title)).toEqual(["Jan"]);
    const februaryRows = await listTransactionsForMonth(USER, yearMonth(2026, 1));
    expect(februaryRows.map((tx) => tx.title)).toEqual(["Feb"]);
  });

  it("saves learned rules", async () => {
    await ensureDefaultData(USER, "Test User");
    await saveLearnedRule(
      createLearnedRule(USER, { merchantKey: "swiggy", learnedCategory: "Food & Dining" }),
    );
    const rules = await listLearnedRules(USER);
    expect(rules).toHaveLength(1);
    expect(rules[0].learnedCategory).toBe("Food & Dining");
  });

  it("clears all user data in one transaction", async () => {
    await ensureDefaultData(USER, "Test User");
    await saveTransaction(createEmptyTransaction(USER, "Test"));
    await clearLocalUserData(USER);

    expect(await listAccounts(USER)).toHaveLength(0);
    expect(await getHousehold(USER)).toBeNull();
    expect(await listBudgets(USER)).toHaveLength(0);
  });
});
