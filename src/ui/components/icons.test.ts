import { describe, expect, it } from "vitest";
import { ALL_CATEGORIES, categoryIconName } from "@/domain/categories";
import { accountSectionType } from "@/domain/accounts";
import { NAV_ITEMS } from "@/app/navigation";
import { SETTINGS_CATEGORIES } from "@/ui/settings/settingsCategories";
import { ICON_GLYPHS } from "@/ui/components/iconGlyphs";
import type { FinancialAccount } from "@/domain/models";

/**
 * Explicit <Icon name="..."> props are validated by scripts/subset-icons.py.
 * This test covers icon names produced dynamically by mapping functions.
 */
function expectIconAvailable(name: string) {
  expect(ICON_GLYPHS[name], `icon "${name}" is missing from the subset font`).toBeDefined();
}

const ACCOUNT_SECTION_ICONS: Record<string, string> = {
  WALLET: "account_balance_wallet",
  BANK: "account_balance",
  DEBIT_CARD: "credit_card",
  CREDIT_CARD: "credit_card",
};

function makeAccount(overrides: Partial<FinancialAccount>): FinancialAccount {
  return {
    id: "a1",
    userId: "u1",
    name: "Account",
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
    createdAtMillis: null,
    updatedAtMillis: null,
    ...overrides,
  };
}

describe("dynamic icon names exist in the subset font", () => {
  it("covers every category, including custom ones", () => {
    for (const category of [...ALL_CATEGORIES, "Pet Care", "Something Else", ""]) {
      expectIconAvailable(categoryIconName(category));
    }
  });

  it("covers every account section", () => {
    const samples = [
      makeAccount({ accountType: "CASH" }),
      makeAccount({ accountType: "BANK" }),
      makeAccount({ accountType: "DEBIT_CARD" }),
      makeAccount({ accountType: "CREDIT_CARD" }),
    ];
    for (const account of samples) {
      expectIconAvailable(ACCOUNT_SECTION_ICONS[accountSectionType(account)]);
    }
  });

  it("covers navigation and settings hub icons", () => {
    for (const item of NAV_ITEMS) expectIconAvailable(item.icon);
    for (const category of SETTINGS_CATEGORIES) expectIconAvailable(category.icon);
  });
});
