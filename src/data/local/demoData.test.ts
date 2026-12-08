import { beforeEach, describe, expect, it } from "vitest";
import { enterDemoAccount } from "@/data/local/demoData";
import { listAccounts, listBudgets, listTransactions } from "@/data/local/localRepository";
import { resetLocalDb } from "@/test/resetLocalDb";

beforeEach(async () => {
  await resetLocalDb();
  localStorage.clear();
});

describe("demo account", () => {
  it("seeds a complete demo dataset", async () => {
    const user = await enterDemoAccount();
    expect(user.username).toBe("demo");

    const accounts = await listAccounts(user.id);
    expect(accounts.length).toBeGreaterThanOrEqual(4);

    const transactions = await listTransactions(user.id);
    expect(transactions.length).toBeGreaterThanOrEqual(25);
    expect(transactions.some((tx) => tx.type === "INCOME")).toBe(true);
    expect(transactions.some((tx) => tx.visibility === "PERSONAL")).toBe(true);

    const budgets = await listBudgets(user.id);
    expect(budgets.length).toBeGreaterThanOrEqual(4);
  });

  it("is idempotent", async () => {
    const first = await enterDemoAccount();
    const firstTransactions = (await listTransactions(first.id)).length;
    const firstAccounts = (await listAccounts(first.id)).length;
    const second = await enterDemoAccount();
    expect(second.id).toBe(first.id);
    expect(await listTransactions(second.id)).toHaveLength(firstTransactions);
    expect(await listAccounts(second.id)).toHaveLength(firstAccounts);
    expect(firstAccounts).toBe(4);
  });
});
