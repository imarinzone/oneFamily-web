import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CreditCardSpendRule } from "@/domain/creditCardRules";

/**
 * Credit card spend targets and extra limits.
 *
 * Android keeps these in SharedPreferences (device-level), so the web keeps
 * them in localStorage rather than Firestore.
 */
interface CreditCardRulesState {
  rules: CreditCardSpendRule[];
  /** Normalizes and saves a rule; returns null for a non-positive amount. */
  upsertRule: (rule: CreditCardSpendRule) => CreditCardSpendRule | null;
  deleteRule: (id: string) => void;
  toggleRule: (id: string, enabled: boolean) => void;
}

function newRuleId(): string {
  return `ccrule_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export const useCreditCardRulesStore = create<CreditCardRulesState>()(
  persist(
    (set, get) => ({
      rules: [],
      upsertRule: (rule) => {
        if (!(rule.amount > 0)) return null;
        const normalized: CreditCardSpendRule = {
          ...rule,
          id: rule.id.trim() || newRuleId(),
          accountId: rule.accountId.trim().slice(0, 128),
          accountName: rule.accountName.trim().slice(0, 100),
          label: rule.label.trim().slice(0, 80),
          amount: Math.max(rule.amount, 0),
          startYear: clamp(rule.startYear, 2000, 2100),
          startMonth: clamp(rule.startMonth, 0, 12),
          startDay: clamp(rule.startDay, 1, 31),
          quarter: clamp(rule.quarter, 0, 4),
          durationMonths: clamp(rule.durationMonths, 1, 24),
        };
        set({
          rules: [...get().rules.filter((row) => row.id !== normalized.id), normalized],
        });
        return normalized;
      },
      deleteRule: (id) => set({ rules: get().rules.filter((rule) => rule.id !== id) }),
      toggleRule: (id, enabled) =>
        set({
          rules: get().rules.map((rule) =>
            rule.id === id ? { ...rule, isEnabled: enabled } : rule,
          ),
        }),
    }),
    { name: "one-family.credit-card-rules" },
  ),
);
