import { expect, test } from "@playwright/test";

test("loads the app shell and navigates between tabs", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();

  await page.getByRole("link", { name: "Transactions", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Transactions", level: 1 })).toBeVisible();

  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
});

test("appearance settings switch the theme", async ({ page }) => {
  await page.goto("/settings/appearance");
  await expect(page.getByRole("heading", { name: "Appearance", level: 1 })).toBeVisible();

  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.getByRole("button", { name: "Light", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("demo account shows the ledger and can add a transaction", async ({ page }) => {
  await page.goto("/auth");
  await page.getByRole("button", { name: "Try the demo" }).click();

  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  await expect(page.getByText("Sharma Family").first()).toBeVisible();
  await expect(page.getByText("BigBasket").first()).toBeVisible();

  await page.locator('button[aria-label="Add transaction"]').click();
  const dialog = page.getByRole("dialog", { name: "Add transaction" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Amount").fill("321.50");
  await dialog.getByPlaceholder("e.g. BigBasket groceries").fill("E2E Coffee");
  await dialog.getByRole("button", { name: "Add transaction" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText("E2E Coffee").first()).toBeVisible();
});

test("settings pages render", async ({ page }) => {
  for (const [path, heading] of [
    ["/settings", "Settings"],
    ["/settings/family", "Family & Household"],
    ["/settings/notifications", "Notifications"],
    ["/settings/currency-data", "Currency & Data"],
    ["/settings/advanced", "Advanced"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
  }
});

test("installed app shell works offline", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Ensure the service worker controls this page before going offline.
  await page.reload();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
