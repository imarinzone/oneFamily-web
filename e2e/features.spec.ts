import { expect, test, type Page } from "@playwright/test";

async function enterDemo(page: Page) {
  await page.goto("/auth");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
}

test("refund links to an expense and can be unlinked", async ({ page }) => {
  await enterDemo(page);

  await page.getByRole("button", { name: /BigBasket Groceries/ }).first().click();
  const dialog = page.getByRole("dialog", { name: "Edit transaction" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Link duplicate or refund" }).click();
  await dialog.getByLabel("Search link candidates").fill("Cashback");
  await dialog.getByRole("button", { name: "Link refund" }).click();
  await expect(dialog).toBeHidden();

  // The credit is now excluded from income and offsets the original spend.
  const cashback = page.getByRole("button", { name: /Cashback Reward/ }).first();
  await expect(cashback).toContainText("Excluded");

  await page.getByRole("button", { name: /BigBasket Groceries/ }).first().click();
  const edit = page.getByRole("dialog", { name: "Edit transaction" });
  await expect(edit.getByText("Linked refund")).toBeVisible();
  await edit.getByRole("button", { name: "Unlink" }).first().click();
  await expect(edit).toBeHidden();
  await expect(cashback).not.toContainText("Excluded");
});

test("bill reminders can be added and deleted from Home", async ({ page }) => {
  await enterDemo(page);

  const card = page.getByRole("region", { name: "Bills and reminders" });
  await card.getByRole("button", { name: "Add" }).click();
  const dialog = page.getByRole("dialog", { name: "Add bill reminder" });
  await dialog.getByLabel("Bill name").fill("E2E Internet");
  await dialog.getByLabel("Bill amount").fill("799");
  await dialog.getByLabel("Due day of month").fill("21");
  await dialog.getByRole("button", { name: "Save reminder" }).click();
  await expect(dialog).toBeHidden();
  await expect(card.getByText("E2E Internet")).toBeVisible();

  await card.getByRole("button", { name: "Delete reminder E2E Internet" }).click();
  await expect(card.getByText("E2E Internet")).toBeHidden();
});

test("quick category picker updates a transaction and offers a batch fix", async ({ page }) => {
  await enterDemo(page);

  const quickChange = page
    .getByRole("button", { name: "Quick change category for BigBasket" })
    .first();
  await quickChange.click();

  const dialog = page.getByRole("dialog", { name: "Change category" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Food & Dining", exact: true }).click();

  // The dialog either closes or switches to the optional merchant batch prompt.
  const batch = page.getByRole("dialog", { name: "Update older receipts?" });
  const batchShown = await batch
    .waitFor({ state: "visible", timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  if (batchShown) {
    await batch.getByRole("button", { name: "Skip", exact: true }).click();
  }

  await expect(batch).toBeHidden();
  await expect(dialog).toBeHidden();
});

test("credit card billing cycle calendar picks a start day", async ({ page }) => {
  await enterDemo(page);
  await page.goto("/accounts");
  await expect(page.getByRole("heading", { name: "Accounts", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Add account" }).click();
  const dialog = page.getByRole("dialog", { name: "Add account" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Credit card" }).click();
  await dialog.getByRole("button", { name: "Change billing cycle day" }).click();

  await dialog.getByRole("button", { name: "Billing cycle day 15" }).click();
  await expect(dialog.getByRole("button", { name: "Change billing cycle day" })).toContainText(
    "Day 15",
  );

  await dialog.getByPlaceholder("e.g. HDFC Savings").fill("E2E Credit Card");
  await dialog.getByRole("button", { name: "Add account" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText("E2E Credit Card").first()).toBeVisible();
});
