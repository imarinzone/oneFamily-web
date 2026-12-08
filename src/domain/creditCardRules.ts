import { isIncomeCategory } from "@/domain/categories";
import { countedExpense } from "@/domain/ledger";
import type { ExpenseTransaction, FinancialAccount } from "@/domain/models";

/**
 * Credit card spend targets / limits.
 *
 * Ported 1:1 from Android's `CreditCardSpendRule` + `CreditCardRulePeriodUtils`
 * so both clients compute identical windows and progress.
 */

export type CreditCardRuleKind = "SPEND_TARGET" | "SPEND_LIMIT";
export type CreditCardRulePeriod =
  | "YEARLY"
  | "QUARTERLY"
  | "HALF_YEARLY"
  | "MONTHLY"
  | "CUSTOM";

export const CREDIT_CARD_RULE_KINDS: ReadonlyArray<{
  value: CreditCardRuleKind;
  label: string;
}> = [
  { value: "SPEND_TARGET", label: "Spend Target" },
  { value: "SPEND_LIMIT", label: "Spend Limit" },
];

export const CREDIT_CARD_RULE_PERIODS: ReadonlyArray<{
  value: CreditCardRulePeriod;
  label: string;
  shortLabel: string;
}> = [
  { value: "YEARLY", label: "Yearly", shortLabel: "Year" },
  { value: "QUARTERLY", label: "Quarterly", shortLabel: "Quarter" },
  { value: "HALF_YEARLY", label: "Half-Yearly", shortLabel: "6 Mo" },
  { value: "MONTHLY", label: "Monthly", shortLabel: "Month" },
  { value: "CUSTOM", label: "Custom", shortLabel: "Custom" },
];

export const MONTH_SHORT_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

export function ruleKindLabel(kind: string | null | undefined): CreditCardRuleKind {
  return kind?.toUpperCase() === "SPEND_LIMIT" ? "SPEND_LIMIT" : "SPEND_TARGET";
}

export function rulePeriodLabel(period: string | null | undefined): CreditCardRulePeriod {
  const normalized = period?.trim().toUpperCase();
  return (
    CREDIT_CARD_RULE_PERIODS.find((option) => option.value === normalized)?.value ?? "YEARLY"
  );
}

export interface CreditCardSpendRule {
  id: string;
  accountId: string;
  accountName: string;
  label: string;
  kind: CreditCardRuleKind;
  amount: number;
  period: CreditCardRulePeriod;
  startYear: number;
  /** 0 = auto current month (MONTHLY); 1..12 = Jan..Dec. */
  startMonth: number;
  startDay: number;
  /** 0 = auto current quarter/half; 1..4 for QUARTERLY, 1..2 for HALF_YEARLY. */
  quarter: number;
  durationMonths: number;
  customStartMillis: number;
  customEndMillis: number;
  recurringYearly: boolean;
  isEnabled: boolean;
}

export interface ResolvedRuleWindow {
  startMillis: number;
  endMillis: number;
  periodLabel: string;
  dateRangeLabel: string;
}

export interface CreditCardRuleProgress {
  rule: CreditCardSpendRule;
  spent: number;
  periodLabel: string;
  dateRangeLabel: string;
  windowStartMillis: number;
  windowEndMillis: number;
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

function startOfDay(year: number, month1Based: number, dayOfMonth: number): Date {
  const monthIndex = Math.min(Math.max(month1Based - 1, 0), 11);
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return new Date(year, monthIndex, Math.min(Math.max(dayOfMonth, 1), lastDay), 0, 0, 0, 0);
}

export function matchesAccount(rule: CreditCardSpendRule, account: FinancialAccount): boolean {
  if (rule.accountId.trim() && rule.accountId.toLowerCase() === account.id.toLowerCase()) {
    return true;
  }
  const ruleName = rule.accountName.trim().toLowerCase();
  const accountName = account.name.trim().toLowerCase();
  if (ruleName && accountName && ruleName === accountName) return true;
  if (
    account.lastFourDigits.length === 4 &&
    ruleName.includes(account.lastFourDigits) &&
    account.bankName.trim() &&
    ruleName.includes(account.bankName.trim().toLowerCase())
  ) {
    return true;
  }
  return false;
}

export function resolveRuleWindow(
  rule: CreditCardSpendRule,
  referenceMillis: number,
): ResolvedRuleWindow {
  const now = new Date(referenceMillis);
  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth() + 1;
  const baseStartYear = Math.min(Math.max(rule.startYear, 2000), 2100);
  const recurringSuffix = rule.recurringYearly
    ? baseStartYear < nowYear
      ? ` · Yearly since ${baseStartYear}`
      : " · Recurring Yearly"
    : "";

  let start: Date;
  let end: Date;
  let shortScope: string;

  switch (rule.period) {
    case "YEARLY": {
      const anchorMonth = Math.min(Math.max(rule.startMonth, 1), 12);
      const anchorDay = Math.min(Math.max(rule.startDay, 1), 28);
      const activeYear = rule.recurringYearly
        ? anchorMonth > 1 && nowMonth < anchorMonth && nowYear - 1 >= baseStartYear
          ? nowYear - 1
          : Math.max(baseStartYear, nowYear)
        : baseStartYear;
      start = startOfDay(activeYear, anchorMonth, anchorDay);
      end = new Date(start);
      end.setFullYear(end.getFullYear() + 1);
      end.setMilliseconds(-1);
      shortScope =
        anchorMonth === 1 && anchorDay === 1
          ? String(activeYear)
          : `${MONTH_SHORT_NAMES[anchorMonth - 1]} ${activeYear} – ${MONTH_SHORT_NAMES[(anchorMonth + 10) % 12]} ${activeYear + 1}`;
      break;
    }
    case "QUARTERLY": {
      const activeYear = rule.recurringYearly ? Math.max(baseStartYear, nowYear) : baseStartYear;
      const effectiveQuarter =
        rule.quarter >= 1 && rule.quarter <= 4
          ? rule.quarter
          : Math.floor((nowMonth - 1) / 3) + 1;
      const quarterStartMonth = (effectiveQuarter - 1) * 3 + 1;
      start = startOfDay(activeYear, quarterStartMonth, 1);
      end = new Date(start);
      end.setMonth(end.getMonth() + 3);
      end.setMilliseconds(-1);
      shortScope =
        rule.quarter === 0
          ? `Q${effectiveQuarter} ${activeYear} (Auto)`
          : `Q${effectiveQuarter} ${activeYear}`;
      break;
    }
    case "HALF_YEARLY": {
      const activeYear = rule.recurringYearly ? Math.max(baseStartYear, nowYear) : baseStartYear;
      const effectiveHalf =
        rule.quarter >= 1 && rule.quarter <= 2 ? rule.quarter : nowMonth <= 6 ? 1 : 2;
      const halfStartMonth = effectiveHalf === 1 ? 1 : 7;
      start = startOfDay(activeYear, halfStartMonth, 1);
      end = new Date(start);
      end.setMonth(end.getMonth() + 6);
      end.setMilliseconds(-1);
      shortScope =
        rule.quarter === 0
          ? `H${effectiveHalf} ${activeYear} (Auto)`
          : `H${effectiveHalf} ${activeYear}`;
      break;
    }
    case "MONTHLY": {
      const activeYear = rule.recurringYearly ? Math.max(baseStartYear, nowYear) : baseStartYear;
      const effectiveMonth = rule.startMonth >= 1 && rule.startMonth <= 12 ? rule.startMonth : nowMonth;
      start = startOfDay(activeYear, effectiveMonth, 1);
      end = new Date(start);
      end.setMonth(end.getMonth() + 1);
      end.setMilliseconds(-1);
      shortScope = `${MONTH_SHORT_NAMES[effectiveMonth - 1]} ${activeYear}${rule.startMonth === 0 ? " (Auto)" : ""}`;
      break;
    }
    case "CUSTOM":
    default: {
      if (rule.customStartMillis > 0 && rule.customEndMillis >= rule.customStartMillis) {
        const baseStart = new Date(rule.customStartMillis);
        const baseEnd = new Date(rule.customEndMillis);
        const yearDelta = rule.recurringYearly
          ? Math.max(Math.max(baseStartYear, nowYear) - baseStart.getFullYear(), 0)
          : 0;
        start = new Date(baseStart);
        start.setFullYear(start.getFullYear() + yearDelta);
        start.setHours(0, 0, 0, 0);
        end = new Date(baseEnd);
        end.setFullYear(end.getFullYear() + yearDelta);
        end.setHours(23, 59, 59, 999);
        shortScope = "Custom";
      } else {
        const anchorMonth = Math.min(Math.max(rule.startMonth, 1), 12);
        const anchorDay = Math.min(Math.max(rule.startDay, 1), 28);
        const spanMonths = Math.min(Math.max(rule.durationMonths, 1), 24);
        let activeYear: number;
        if (rule.recurringYearly) {
          if (nowMonth < anchorMonth && nowYear - 1 >= baseStartYear) {
            const prevStart = startOfDay(nowYear - 1, anchorMonth, anchorDay);
            const prevEnd = new Date(prevStart);
            prevEnd.setMonth(prevEnd.getMonth() + spanMonths);
            prevEnd.setMilliseconds(-1);
            activeYear =
              referenceMillis >= prevStart.getTime() && referenceMillis <= prevEnd.getTime()
                ? nowYear - 1
                : Math.max(baseStartYear, nowYear);
          } else {
            activeYear = Math.max(baseStartYear, nowYear);
          }
        } else {
          activeYear = baseStartYear;
        }
        start = startOfDay(activeYear, anchorMonth, anchorDay);
        end = new Date(start);
        end.setMonth(end.getMonth() + spanMonths);
        end.setMilliseconds(-1);
        shortScope =
          spanMonths === 1
            ? `${MONTH_SHORT_NAMES[anchorMonth - 1]} ${activeYear}`
            : `${spanMonths}mo from ${MONTH_SHORT_NAMES[anchorMonth - 1]} ${activeYear}`;
      }
      break;
    }
  }

  return {
    startMillis: start.getTime(),
    endMillis: end.getTime(),
    periodLabel: `${shortScope}${recurringSuffix}`,
    dateRangeLabel: `${DATE_FORMAT.format(start)} – ${DATE_FORMAT.format(end)}`,
  };
}

export function evaluateSingleRule(
  rule: CreditCardSpendRule,
  accountTransactions: ExpenseTransaction[],
  referenceMillis: number,
): CreditCardRuleProgress {
  const window = resolveRuleWindow(rule, referenceMillis);
  const spent = accountTransactions
    .filter(
      (tx) =>
        !tx.isExcludedFromExpense &&
        tx.type !== "INCOME" &&
        !isIncomeCategory(tx.category) &&
        tx.transactionDateMillis >= window.startMillis &&
        tx.transactionDateMillis <= window.endMillis,
    )
    .reduce((total, tx) => total + countedExpense(tx), 0);
  return {
    rule,
    spent,
    periodLabel: window.periodLabel,
    dateRangeLabel: window.dateRangeLabel,
    windowStartMillis: window.startMillis,
    windowEndMillis: window.endMillis,
  };
}

export function evaluateRulesForAccount(
  account: FinancialAccount,
  allRules: CreditCardSpendRule[],
  accountTransactions: ExpenseTransaction[],
  referenceMillis: number,
): CreditCardRuleProgress[] {
  return allRules
    .filter((rule) => rule.isEnabled && rule.amount > 0 && matchesAccount(rule, account))
    .map((rule) => evaluateSingleRule(rule, accountTransactions, referenceMillis))
    .sort((a, b) => {
      const kindOrder =
        (a.rule.kind === "SPEND_TARGET" ? 0 : 1) - (b.rule.kind === "SPEND_TARGET" ? 0 : 1);
      if (kindOrder !== 0) return kindOrder;
      const periodOrder = (r: CreditCardSpendRule) =>
        CREDIT_CARD_RULE_PERIODS.findIndex((option) => option.value === r.period);
      return periodOrder(a.rule) - periodOrder(b.rule);
    });
}

export function defaultRuleLabel(
  kind: CreditCardRuleKind,
  period: CreditCardRulePeriod,
  quarter = 0,
  startMonth = 1,
): string {
  const suffix = kind === "SPEND_TARGET" ? "Target" : "Limit";
  switch (period) {
    case "YEARLY":
      return `Annual Spend ${suffix}`;
    case "QUARTERLY":
      return quarter >= 1 && quarter <= 4 ? `Q${quarter} Spend ${suffix}` : `Quarterly Spend ${suffix}`;
    case "HALF_YEARLY":
      return quarter >= 1 && quarter <= 2 ? `H${quarter} Spend ${suffix}` : `Half-Yearly ${suffix}`;
    case "MONTHLY":
      return startMonth >= 1 && startMonth <= 12
        ? `${MONTH_SHORT_NAMES[startMonth - 1]} Spend ${suffix}`
        : `Monthly Spend ${suffix}`;
    default:
      return `Custom Spend ${suffix}`;
  }
}

// --- Progress helpers (the Android data class getters) ---

export function progressFraction(progress: CreditCardRuleProgress): number {
  return progress.rule.amount > 0
    ? Math.max(progress.spent / progress.rule.amount, 0)
    : 0;
}

export function progressPercentage(progress: CreditCardRuleProgress): number {
  return progress.rule.amount > 0
    ? Math.trunc((progress.spent / progress.rule.amount) * 100)
    : 0;
}

export function remainingAmount(progress: CreditCardRuleProgress): number {
  return Math.max(progress.rule.amount - progress.spent, 0);
}

export function overAmount(progress: CreditCardRuleProgress): number {
  return Math.max(progress.spent - progress.rule.amount, 0);
}

export function isTargetReached(progress: CreditCardRuleProgress): boolean {
  return (
    progress.rule.kind === "SPEND_TARGET" &&
    progress.rule.amount > 0 &&
    progress.spent >= progress.rule.amount
  );
}

export function isLimitExceeded(progress: CreditCardRuleProgress): boolean {
  return (
    progress.rule.kind === "SPEND_LIMIT" &&
    progress.rule.amount > 0 &&
    progress.spent >= progress.rule.amount
  );
}

export function isLimitWarning(progress: CreditCardRuleProgress): boolean {
  return (
    progress.rule.kind === "SPEND_LIMIT" &&
    progress.rule.amount > 0 &&
    progressPercentage(progress) >= 80 &&
    !isLimitExceeded(progress)
  );
}
