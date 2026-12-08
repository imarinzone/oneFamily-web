import { useMemo, useState, type FormEvent } from "react";
import {
  CREDIT_CARD_RULE_KINDS,
  CREDIT_CARD_RULE_PERIODS,
  MONTH_SHORT_NAMES,
  defaultRuleLabel,
  evaluateRulesForAccount,
  isLimitExceeded,
  isLimitWarning,
  isTargetReached,
  matchesAccount,
  progressPercentage,
  resolveRuleWindow,
  type CreditCardRuleKind,
  type CreditCardRulePeriod,
  type CreditCardRuleProgress,
  type CreditCardSpendRule,
} from "@/domain/creditCardRules";
import { formatCurrency } from "@/domain/money";
import type { ExpenseTransaction, FinancialAccount } from "@/domain/models";
import { useLedger } from "@/state/ledger";
import { useCreditCardRulesStore } from "@/state/creditCardRules";
import { usePreferencesStore } from "@/state/preferences";
import { Icon } from "@/ui/components/Icon";
import { cn } from "@/ui/cn";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none";

const chipClass = (selected: boolean) =>
  cn(
    "shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
    selected
      ? "bg-primary text-on-primary"
      : "border border-outline-variant/50 bg-surface-low text-on-surface-variant hover:bg-surface-high",
  );

function kindIcon(kind: CreditCardRuleKind): string {
  return kind === "SPEND_TARGET" ? "flag" : "shield";
}

export function CreditCardRuleProgressItem({
  progress,
  currencySymbol,
  onEdit,
  onDelete,
  showCardName = false,
}: {
  progress: CreditCardRuleProgress;
  currencySymbol: string;
  onEdit?: (rule: CreditCardSpendRule) => void;
  onDelete?: (rule: CreditCardSpendRule) => void;
  showCardName?: boolean;
}) {
  const { rule, spent } = progress;
  const percent = progressPercentage(progress);
  const reached = isTargetReached(progress);
  const exceeded = isLimitExceeded(progress);
  const warning = isLimitWarning(progress);
  const barColor = exceeded
    ? "bg-danger"
    : warning
      ? "bg-warning"
      : rule.kind === "SPEND_TARGET"
        ? "bg-primary"
        : "bg-success";

  return (
    <div className="space-y-2 rounded-2xl border border-outline-variant/40 bg-surface p-3">
      <div className="flex items-start gap-2">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-xl",
            rule.kind === "SPEND_TARGET"
              ? "bg-primary-container text-on-primary-container"
              : "bg-tertiary-container text-on-tertiary-container",
          )}
        >
          <Icon name={kindIcon(rule.kind)} size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">
            {rule.label || defaultRuleLabel(rule.kind, rule.period, rule.quarter, rule.startMonth)}
          </p>
          <p className="truncate text-[11px] text-on-surface-variant">
            {showCardName && rule.accountName ? `${rule.accountName} · ` : ""}
            {rule.kind === "SPEND_TARGET" ? "Target" : "Limit"} ·{" "}
            {CREDIT_CARD_RULE_PERIODS.find((option) => option.value === rule.period)?.shortLabel}
          </p>
          <p className="truncate text-[11px] text-on-surface-variant">
            {progress.periodLabel} • {progress.dateRangeLabel}
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          {onEdit ? (
            <button
              type="button"
              aria-label={`Edit rule ${rule.label || "spend rule"}`}
              onClick={() => onEdit(rule)}
              className="flex size-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
            >
              <Icon name="edit" size={16} />
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              aria-label={`Delete rule ${rule.label || "spend rule"}`}
              onClick={() => onDelete(rule)}
              className="flex size-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container"
            >
              <Icon name="delete" size={16} />
            </button>
          ) : null}
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span
            className={cn(
              "font-bold",
              exceeded ? "text-danger" : warning ? "text-warning" : "text-on-surface-variant",
            )}
          >
            {reached
              ? "Target reached"
              : exceeded
                ? "Limit exceeded"
                : warning
                  ? "Near limit"
                  : rule.kind === "SPEND_TARGET"
                    ? "Progress"
                    : "Used"}
          </span>
          <span className="font-mono font-bold">
            {formatCurrency(spent, currencySymbol)} / {formatCurrency(rule.amount, currencySymbol)} ({percent}%)
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-high">
          <div
            className={cn("h-full rounded-full transition-all", barColor)}
            style={{ width: `${Math.min(Math.max(percent, 0), 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function CompactCreditCardRulesStrip({
  progresses,
  currencySymbol,
}: {
  progresses: CreditCardRuleProgress[];
  currencySymbol: string;
}) {
  if (progresses.length === 0) return null;
  return (
    <span className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1">
      {progresses.slice(0, 6).map((progress) => {
        const percent = progressPercentage(progress);
        return (
          <span
            key={progress.rule.id}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-[11px] font-bold",
              isLimitExceeded(progress)
                ? "bg-error-container text-on-error-container"
                : isLimitWarning(progress)
                  ? "bg-warning/20 text-warning"
                  : isTargetReached(progress)
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-surface-high text-on-surface-variant",
            )}
          >
            {(progress.rule.label || progress.rule.kind === "SPEND_TARGET" ? "Target" : "Limit")}:{" "}
            {percent}% ({formatCurrency(progress.spent, currencySymbol)}/
            {formatCurrency(progress.rule.amount, currencySymbol)})
          </span>
        );
      })}
    </span>
  );
}

export function CreditCardAdvancedRulesCard({
  card,
  transactions,
  currencySymbol,
  title = "Spend Targets & Extra Limits",
  subtitle = "Advanced · Recurring annual milestones & custom period limits",
  showCardNameOnItems = false,
}: {
  card: FinancialAccount;
  transactions: ExpenseTransaction[];
  currencySymbol: string;
  title?: string;
  subtitle?: string;
  showCardNameOnItems?: boolean;
}) {
  const rules = useCreditCardRulesStore((state) => state.rules);
  const deleteRule = useCreditCardRulesStore((state) => state.deleteRule);
  const [editingRule, setEditingRule] = useState<CreditCardSpendRule | null>(null);
  const [showDialog, setShowDialog] = useState(false);
  const [referenceMillis] = useState(() => Date.now());

  const progresses = useMemo(
    () => evaluateRulesForAccount(card, rules, transactions, referenceMillis),
    [card, rules, transactions, referenceMillis],
  );

  return (
    <section
      aria-label="Credit card spend targets"
      className="rounded-3xl border border-outline-variant/40 bg-surface-low p-4"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold">{title}</h2>
          <p className="text-[11px] text-on-surface-variant">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingRule(null);
            setShowDialog(true);
          }}
          className="flex shrink-0 items-center gap-1 rounded-full bg-secondary-container px-3 py-1 text-xs font-bold text-on-secondary-container"
        >
          <Icon name="add" size={14} />
          Add
        </button>
      </div>

      {progresses.length === 0 ? (
        <p className="text-sm text-on-surface-variant">
          No spend targets or extra limits yet. Tap Add to set a recurring yearly spend target or an
          additional quarter, month, or custom period limit.
        </p>
      ) : (
        <div className="space-y-2">
          {progresses.map((progress) => (
            <CreditCardRuleProgressItem
              key={progress.rule.id}
              progress={progress}
              currencySymbol={currencySymbol}
              showCardName={showCardNameOnItems}
              onEdit={(rule) => {
                setEditingRule(rule);
                setShowDialog(true);
              }}
              onDelete={(rule) => deleteRule(rule.id)}
            />
          ))}
        </div>
      )}

      {showDialog ? (
        <AddEditCreditCardRuleDialog
          cards={[card]}
          lockedCard={card}
          editingRule={editingRule}
          onClose={() => setShowDialog(false)}
          onSaved={() => setShowDialog(false)}
        />
      ) : null}
    </section>
  );
}

const QUICK_YEAR_SPAN = 4;

export function AddEditCreditCardRuleDialog({
  cards,
  lockedCard = null,
  editingRule = null,
  onClose,
  onSaved,
}: {
  cards: FinancialAccount[];
  lockedCard?: FinancialAccount | null;
  editingRule?: CreditCardSpendRule | null;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const upsertRule = useCreditCardRulesStore((state) => state.upsertRule);
  const currentYear = new Date().getFullYear();

  const selectableCards = lockedCard ? [lockedCard] : cards;
  const [accountId, setAccountId] = useState(
    lockedCard?.id ?? editingRule?.accountId ?? selectableCards[0]?.id ?? "",
  );
  const [accountName, setAccountName] = useState(
    lockedCard?.name ?? editingRule?.accountName ?? selectableCards[0]?.name ?? "",
  );
  const [kind, setKind] = useState<CreditCardRuleKind>(editingRule?.kind ?? "SPEND_TARGET");
  const [period, setPeriod] = useState<CreditCardRulePeriod>(editingRule?.period ?? "YEARLY");
  const [amountText, setAmountText] = useState(
    editingRule && editingRule.amount > 0
      ? Number.isInteger(editingRule.amount)
        ? String(editingRule.amount)
        : String(editingRule.amount)
      : "",
  );
  const [labelText, setLabelText] = useState(editingRule?.label ?? "");
  const [startYear, setStartYear] = useState(
    Math.min(Math.max(editingRule?.startYear ?? currentYear, 2000), 2100),
  );
  const [startYearText, setStartYearText] = useState(
    String(Math.min(Math.max(editingRule?.startYear ?? currentYear, 2000), 2100)),
  );
  const [startMonth, setStartMonth] = useState(editingRule?.startMonth ?? 1);
  const [quarter, setQuarter] = useState(editingRule?.quarter ?? 0);
  const [durationMonths, setDurationMonths] = useState(
    Math.min(Math.max(editingRule?.durationMonths ?? 3, 1), 24),
  );
  const [recurringYearly, setRecurringYearly] = useState(editingRule?.recurringYearly ?? true);
  const [showAnchorMonth, setShowAnchorMonth] = useState(
    editingRule?.period === "YEARLY" && (editingRule?.startMonth ?? 1) > 1,
  );
  const [attemptedSave, setAttemptedSave] = useState(false);
  const [referenceMillis] = useState(() => Date.now());

  const parsedAmount = Number.parseFloat(amountText.replace(/,/g, "")) || 0;
  const amountError =
    attemptedSave && parsedAmount <= 0 ? "Enter an amount greater than 0." : null;
  const parsedYear = (() => {
    const value = Number.parseInt(startYearText, 10);
    return value >= 2000 && value <= 2100 ? value : startYear;
  })();
  const yearError =
    attemptedSave &&
    !((Number.parseInt(startYearText, 10) || 0) >= 2000 && (Number.parseInt(startYearText, 10) || 0) <= 2100)
      ? "Enter a valid 4-digit year (2000–2100)."
      : null;

  const previewRule: CreditCardSpendRule = useMemo(
    () => ({
      id: editingRule?.id ?? "",
      accountId,
      accountName,
      label: labelText.trim(),
      kind,
      amount: Math.max(parsedAmount, 1),
      period,
      startYear: parsedYear,
      startMonth:
        period === "YEARLY"
          ? showAnchorMonth
            ? Math.min(Math.max(startMonth, 1), 12)
            : 1
          : period === "MONTHLY"
            ? Math.min(Math.max(startMonth, 0), 12)
            : period === "CUSTOM"
              ? Math.min(Math.max(startMonth, 1), 12)
              : 1,
      quarter:
        period === "QUARTERLY"
          ? Math.min(Math.max(quarter, 0), 4)
          : period === "HALF_YEARLY"
            ? Math.min(Math.max(quarter, 0), 2)
            : 0,
      durationMonths: period === "CUSTOM" ? Math.min(Math.max(durationMonths, 1), 24) : 12,
      startDay: 1,
      customStartMillis: 0,
      customEndMillis: 0,
      recurringYearly,
      isEnabled: true,
    }),
    [
      accountId,
      accountName,
      labelText,
      kind,
      parsedAmount,
      period,
      parsedYear,
      startMonth,
      quarter,
      durationMonths,
      recurringYearly,
      showAnchorMonth,
      editingRule,
    ],
  );
  const previewWindow = useMemo(
    () => resolveRuleWindow(previewRule, referenceMillis),
    [previewRule, referenceMillis],
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setAttemptedSave(true);
    if (parsedAmount <= 0) return;
    const yearValue = Number.parseInt(startYearText, 10);
    if (!(yearValue >= 2000 && yearValue <= 2100)) return;

    const saved = upsertRule({
      ...previewRule,
      id: editingRule?.id ?? "",
      label:
        labelText.trim() ||
        defaultRuleLabel(kind, period, quarter, previewRule.startMonth),
    });
    if (saved) {
      onSaved?.();
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cc-rule-dialog-title"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-outline-variant/40 bg-surface pb-safe shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant/30 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
              <Icon name={kindIcon(kind)} size={20} />
            </span>
            <div className="min-w-0">
              <h2 id="cc-rule-dialog-title" className="truncate font-display text-lg font-bold">
                {editingRule ? "Edit Card Target / Limit" : "Add Card Target / Limit"}
              </h2>
              <p className="truncate text-xs text-on-surface-variant">
                {lockedCard?.name ?? "Advanced Credit Card Rule"}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close credit card rule"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {lockedCard === null && selectableCards.length > 0 ? (
            <div className="space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Credit card
              </span>
              <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1">
                {selectableCards.map((card) => {
                  const chosen = accountId === card.id || (!accountId && accountName === card.name);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => {
                        setAccountId(card.id);
                        setAccountName(card.name);
                      }}
                      className={chipClass(chosen)}
                    >
                      {card.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Rule type
            </span>
            <div className="flex w-full rounded-full border border-outline-variant/50 bg-surface-container p-1">
              {CREDIT_CARD_RULE_KINDS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={kind === option.value}
                  onClick={() => setKind(option.value)}
                  className={cn(
                    "flex-1 rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                    kind === option.value
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:bg-surface-high",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Amount ({lockedCard?.name ? "" : ""}limit or target)
            </span>
            <input
              className={inputClass}
              inputMode="decimal"
              value={amountText}
              onChange={(event) => setAmountText(event.target.value)}
              placeholder="e.g. 100000"
              aria-label="Rule amount"
            />
            {amountError ? (
              <span role="alert" className="text-xs font-medium text-error">
                {amountError}
              </span>
            ) : null}
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Period
            </span>
            <div className="flex flex-wrap gap-2">
              {CREDIT_CARD_RULE_PERIODS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={period === option.value}
                  onClick={() => setPeriod(option.value)}
                  className={chipClass(period === option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="flex items-center justify-between gap-3 rounded-2xl bg-surface-container px-4 py-3"
          >
            <div>
              <p className="text-sm font-semibold">Recurring Every Year</p>
              <p className="text-xs text-on-surface-variant">
                Repeats automatically each year from starting year
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={recurringYearly}
              aria-label="Recurring every year"
              onClick={() => setRecurringYearly((value) => !value)}
              className={cn(
                "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                recurringYearly ? "bg-primary" : "bg-surface-high",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
                  recurringYearly ? "left-[22px]" : "left-0.5",
                )}
              />
            </button>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Start year
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous year"
                onClick={() => {
                  const next = Math.max(parsedYear - 1, 2000);
                  setStartYear(next);
                  setStartYearText(String(next));
                }}
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-high"
              >
                <Icon name="chevron_left" size={20} />
              </button>
              <input
                className={cn(inputClass, "text-center font-mono")}
                inputMode="numeric"
                value={startYearText}
                onChange={(event) => setStartYearText(event.target.value)}
                aria-label="Start year"
              />
              <button
                type="button"
                aria-label="Next year"
                onClick={() => {
                  const next = Math.min(parsedYear + 1, 2100);
                  setStartYear(next);
                  setStartYearText(String(next));
                }}
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface-variant hover:bg-surface-high"
              >
                <Icon name="chevron_right" size={20} />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: QUICK_YEAR_SPAN }, (_, index) => currentYear + index).map(
                (year) => (
                  <button
                    key={year}
                    type="button"
                    aria-pressed={parsedYear === year}
                    onClick={() => {
                      setStartYear(year);
                      setStartYearText(String(year));
                    }}
                    className={chipClass(parsedYear === year)}
                  >
                    {year}
                  </button>
                ),
              )}
            </div>
            {yearError ? (
              <span role="alert" className="text-xs font-medium text-error">
                {yearError}
              </span>
            ) : null}
          </div>

          {period === "YEARLY" ? (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setShowAnchorMonth((value) => !value)}
                className="flex items-center gap-1 text-xs font-bold text-primary"
              >
                <Icon name={showAnchorMonth ? "expand_less" : "expand_more"} size={16} />
                Custom Anniversary Start Month (Optional)
              </button>
              {showAnchorMonth ? (
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                  {MONTH_SHORT_NAMES.map((month, index) => (
                    <button
                      key={month}
                      type="button"
                      aria-pressed={startMonth === index + 1}
                      onClick={() => setStartMonth(index + 1)}
                      className={chipClass(startMonth === index + 1)}
                    >
                      {month}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {period === "QUARTERLY" ? (
            <div className="space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Quarter
              </span>
              <div className="flex flex-wrap gap-2">
                {[0, 1, 2, 3, 4].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={quarter === value}
                    onClick={() => setQuarter(value)}
                    className={chipClass(quarter === value)}
                  >
                    {value === 0 ? "Auto" : `Q${value}`}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {period === "HALF_YEARLY" ? (
            <div className="space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Half-Year Window
              </span>
              <div className="flex flex-wrap gap-2">
                {[0, 1, 2].map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={quarter === value}
                    onClick={() => setQuarter(value)}
                    className={chipClass(quarter === value)}
                  >
                    {value === 0 ? "Auto" : `H${value}`}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {period === "MONTHLY" ? (
            <div className="space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Month
              </span>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                <button
                  type="button"
                  aria-pressed={startMonth === 0}
                  onClick={() => setStartMonth(0)}
                  className={chipClass(startMonth === 0)}
                >
                  Auto
                </button>
                {MONTH_SHORT_NAMES.map((month, index) => (
                  <button
                    key={month}
                    type="button"
                    aria-pressed={startMonth === index + 1}
                    onClick={() => setStartMonth(index + 1)}
                    className={chipClass(startMonth === index + 1)}
                  >
                    {month}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {period === "CUSTOM" ? (
            <>
              <div className="space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Custom Start Month
                </span>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                  {MONTH_SHORT_NAMES.map((month, index) => (
                    <button
                      key={month}
                      type="button"
                      aria-pressed={startMonth === index + 1}
                      onClick={() => setStartMonth(index + 1)}
                      className={chipClass(startMonth === index + 1)}
                    >
                      {month}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Duration (Months)
                </span>
                <div className="flex flex-wrap gap-2">
                  {[1, 3, 6, 12, 24].map((months) => (
                    <button
                      key={months}
                      type="button"
                      aria-pressed={durationMonths === months}
                      onClick={() => setDurationMonths(months)}
                      className={chipClass(durationMonths === months)}
                    >
                      {months}mo
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          <label className="block space-y-1.5">
            <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Label (optional)
            </span>
            <input
              className={inputClass}
              value={labelText}
              onChange={(event) => setLabelText(event.target.value)}
              placeholder={defaultRuleLabel(kind, period, quarter, previewRule.startMonth)}
              maxLength={80}
              aria-label="Rule label"
            />
          </label>

          <div className="space-y-1 rounded-2xl bg-surface-container px-4 py-3">
            <p className="text-xs font-bold text-primary">{previewWindow.periodLabel}</p>
            <p className="text-[11px] text-on-surface-variant">
              Tracks: {previewWindow.dateRangeLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-outline-variant/30 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-surface-high px-5 py-2.5 text-sm font-bold text-on-surface-variant"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="ml-auto flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-on-primary"
          >
            <Icon name="check" size={18} />
            Save Rule
          </button>
        </div>
      </form>
    </div>
  );
}

/** Compact strip for Home-level summaries. */
export function CreditCardRulesStrip() {
  const ledger = useLedger();
  const rules = useCreditCardRulesStore((state) => state.rules);
  const [referenceMillis] = useState(() => Date.now());
  const progresses = useMemo(
    () =>
      ledger.accounts
        .filter((account) => account.accountType === "CREDIT_CARD")
        .flatMap((account) =>
          evaluateRulesForAccount(account, rules, ledger.transactions, referenceMillis),
        ),
    [ledger.accounts, ledger.transactions, rules, referenceMillis],
  );
  return (
    <CompactCreditCardRulesStrip progresses={progresses} currencySymbol={ledger.currencySymbol} />
  );
}

/** Per-account compact strip for account list cards. */
export function CreditCardRulesForAccount({
  account,
  currencySymbol,
}: {
  account: FinancialAccount;
  currencySymbol: string;
}) {
  const ledger = useLedger();
  const rules = useCreditCardRulesStore((state) => state.rules);
  const [referenceMillis] = useState(() => Date.now());
  const progresses = useMemo(
    () => evaluateRulesForAccount(account, rules, ledger.transactions, referenceMillis),
    [account, rules, ledger.transactions, referenceMillis],
  );
  if (progresses.length === 0) return null;
  return (
    <span className="block">
      <CompactCreditCardRulesStrip progresses={progresses} currencySymbol={currencySymbol} />
    </span>
  );
}

/**
 * Account-detail section for a credit card: the full rules card once expert
 * mode is on or a rule exists, otherwise an unlock card like Android's.
 */
export function CreditCardRulesSection({ card }: { card: FinancialAccount }) {
  const ledger = useLedger();
  const expertModeEnabled = usePreferencesStore((state) => state.expertModeEnabled);
  const setExpertModeEnabled = usePreferencesStore((state) => state.setExpertModeEnabled);
  const rules = useCreditCardRulesStore((state) => state.rules);
  const hasRules = rules.some(
    (rule) => rule.isEnabled && rule.amount > 0 && matchesAccount(rule, card),
  );

  if (expertModeEnabled || hasRules) {
    return (
      <CreditCardAdvancedRulesCard
        card={card}
        transactions={ledger.transactions}
        currencySymbol={ledger.currencySymbol}
      />
    );
  }

  return (
    <section className="flex items-center gap-3 rounded-3xl border border-outline-variant/40 bg-surface-low p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tertiary-container text-on-tertiary-container">
        <Icon name="tune" size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">Advanced: Card Spend Targets</p>
        <p className="text-[11px] text-on-surface-variant">
          Add a recurring yearly spend target &amp; custom period limits
        </p>
      </div>
      <button
        type="button"
        onClick={() => setExpertModeEnabled(true)}
        className="shrink-0 rounded-full bg-secondary-container px-4 py-1.5 text-xs font-bold text-on-secondary-container"
      >
        Enable
      </button>
    </section>
  );
}
