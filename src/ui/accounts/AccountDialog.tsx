import { useEffect, useState, type FormEvent } from "react";
import {
  ACCOUNT_LIMIT_PERIODS,
  accountSectionType,
  type AccountLimitPeriod,
} from "@/domain/accounts";
import type { FinancialAccount } from "@/domain/models";
import { createEmptyAccount, useAccountActions, useLedger } from "@/state/ledger";
import { useAccountDialogStore } from "@/state/accountDialog";
import { BillingCycleCalendar } from "@/ui/accounts/BillingCycleCalendar";
import { Icon } from "@/ui/components/Icon";
import { Switch } from "@/ui/components/Switch";
import { cn } from "@/ui/cn";

const ACCOUNT_TYPE_OPTIONS = [
  { value: "BANK", label: "Bank", icon: "account_balance" },
  { value: "WALLET", label: "Wallet", icon: "account_balance_wallet" },
  { value: "CASH", label: "Cash", icon: "payments" },
  { value: "CREDIT_CARD", label: "Credit card", icon: "credit_card" },
  { value: "DEBIT_CARD", label: "Debit card", icon: "credit_card" },
] as const;

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none";

interface AccountDialogProps {
  editing: FinancialAccount | null;
  onClose: () => void;
}

export function AccountDialog({ editing, onClose }: AccountDialogProps) {
  const ledger = useLedger();
  const actions = useAccountActions();

  const [name, setName] = useState(editing?.name ?? "");
  const [bankName, setBankName] = useState(editing?.bankName ?? "");
  const [accountType, setAccountType] = useState(editing?.accountType ?? "BANK");
  const [lastFourDigits, setLastFourDigits] = useState(editing?.lastFourDigits ?? "");
  const [balance, setBalance] = useState(editing ? String(editing.balance) : "");
  const [creditLimit, setCreditLimit] = useState(editing ? String(editing.creditLimit) : "");
  const [linkedBankAccountId, setLinkedBankAccountId] = useState(
    editing?.linkedBankAccountId ?? "",
  );
  const [monthlySpendLimit, setMonthlySpendLimit] = useState(
    editing ? String(editing.monthlySpendLimit) : "",
  );
  const [billingCycleDay, setBillingCycleDay] = useState(
    editing ? String(editing.billingCycleDay) : "1",
  );
  const [spendLimitPeriod, setSpendLimitPeriod] = useState<AccountLimitPeriod>(
    (editing?.spendLimitPeriod as AccountLimitPeriod) ?? "MONTHLY",
  );
  const [alertThreshold, setAlertThreshold] = useState(
    editing ? String(editing.alertThresholdPercent) : "80",
  );
  const [isHidden, setIsHidden] = useState(editing?.isHidden ?? false);
  const [isSharedVisible, setIsSharedVisible] = useState(editing?.isSharedVisible ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showCyclePicker, setShowCyclePicker] = useState(false);
  const [referenceMillis] = useState(() => Date.now());

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const bankAccounts = ledger.accounts.filter(
    (account) => accountSectionType(account) === "BANK" && account.id !== editing?.id,
  );
  const showLimitFields = accountType === "CREDIT_CARD" || Number(monthlySpendLimit) > 0;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!name.trim()) {
      setError("Give the account a name.");
      return;
    }
    if (ledger.source === "none") {
      setError("Sign in to save accounts.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const base = editing ?? createEmptyAccount(ledger.userId ?? "", { accountType });
      const linkedBank = bankAccounts.find((account) => account.id === linkedBankAccountId);
      await actions.save({
        ...base,
        name: name.trim(),
        bankName: bankName.trim(),
        accountType,
        lastFourDigits: lastFourDigits.trim().slice(0, 10),
        balance: Number.parseFloat(balance) || 0,
        creditLimit: Math.max(Number.parseFloat(creditLimit) || 0, 0),
        linkedBankAccountId: linkedBank?.id ?? "",
        linkedBankAccountName: linkedBank?.name ?? "",
        monthlySpendLimit: Math.max(Number.parseFloat(monthlySpendLimit) || 0, 0),
        billingCycleDay: Math.min(Math.max(Number.parseInt(billingCycleDay, 10) || 1, 1), 31),
        spendLimitPeriod,
        alertThresholdPercent: Math.min(
          Math.max(Number.parseInt(alertThreshold, 10) || 80, 1),
          100,
        ),
        isHidden,
        isSharedVisible,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the account.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editing || saving) return;
    setSaving(true);
    try {
      await actions.remove(editing);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the account.");
      setSaving(false);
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
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-dialog-title"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-outline-variant/40 bg-surface pb-safe shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant/30 px-5 py-4">
          <h2 id="account-dialog-title" className="font-display text-lg font-bold">
            {editing ? "Edit account" : "Add account"}
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex size-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div className="space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Account type
              </span>
              <div className="flex flex-wrap gap-2">
                {ACCOUNT_TYPE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={accountType === option.value}
                    onClick={() => setAccountType(option.value)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                      accountType === option.value
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container text-on-surface-variant hover:bg-surface-high",
                    )}
                  >
                    <Icon name={option.icon} size={16} />
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Account name
              </span>
              <input
                autoFocus
                className={inputClass}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. HDFC Savings"
                maxLength={100}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Bank / provider
                </span>
                <input
                  className={inputClass}
                  value={bankName}
                  onChange={(event) => setBankName(event.target.value)}
                  placeholder="e.g. HDFC Bank"
                  maxLength={100}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Last 4 digits
                </span>
                <input
                  className={inputClass}
                  value={lastFourDigits}
                  onChange={(event) => setLastFourDigits(event.target.value)}
                  placeholder="1234"
                  inputMode="numeric"
                  maxLength={10}
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Current balance
                </span>
                <span className="flex items-center gap-2 rounded-2xl border border-outline-variant/60 bg-surface-container px-4">
                  <span className="font-bold text-on-surface-variant">{ledger.currencySymbol}</span>
                  <input
                    className="w-full bg-transparent py-3 font-mono text-sm focus:outline-none"
                    inputMode="decimal"
                    value={balance}
                    onChange={(event) => setBalance(event.target.value)}
                    placeholder="0.00"
                  />
                </span>
              </label>
              {accountType === "CREDIT_CARD" ? (
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                    Credit limit
                  </span>
                  <span className="flex items-center gap-2 rounded-2xl border border-outline-variant/60 bg-surface-container px-4">
                    <span className="font-bold text-on-surface-variant">
                      {ledger.currencySymbol}
                    </span>
                    <input
                      className="w-full bg-transparent py-3 font-mono text-sm focus:outline-none"
                      inputMode="decimal"
                      value={creditLimit}
                      onChange={(event) => setCreditLimit(event.target.value)}
                      placeholder="0.00"
                    />
                  </span>
                </label>
              ) : null}
            </div>

            {accountType === "DEBIT_CARD" ? (
              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Linked bank account
                </span>
                <select
                  className={inputClass}
                  value={linkedBankAccountId}
                  onChange={(event) => setLinkedBankAccountId(event.target.value)}
                >
                  <option value="">None</option>
                  {bankAccounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <div className="space-y-3 rounded-2xl bg-surface-container px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">Monthly spend limit</p>
                  <p className="text-xs text-on-surface-variant">
                    Track spending for this account against a budget.
                  </p>
                </div>
                <span className="flex w-28 items-center gap-1 rounded-xl border border-outline-variant/60 bg-surface-low px-2">
                  <span className="text-xs font-bold text-on-surface-variant">
                    {ledger.currencySymbol}
                  </span>
                  <input
                    className="w-full bg-transparent py-1.5 font-mono text-sm focus:outline-none"
                    inputMode="decimal"
                    value={monthlySpendLimit}
                    onChange={(event) => setMonthlySpendLimit(event.target.value)}
                    placeholder="0"
                    aria-label="Monthly spend limit"
                  />
                </span>
              </div>

              {showLimitFields ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span className="text-[10px] font-bold tracking-wide text-on-surface-variant uppercase">
                      Cycle day
                    </span>
                    <button
                      type="button"
                      aria-label="Change billing cycle day"
                      aria-expanded={showCyclePicker}
                      onClick={() => setShowCyclePicker((shown) => !shown)}
                      className={cn(
                        "flex w-full items-center justify-between gap-1 rounded-xl border px-3 py-2 text-left text-sm transition-colors",
                        showCyclePicker
                          ? "border-primary bg-primary-container/40"
                          : "border-outline-variant/60 bg-surface-low hover:bg-surface-container",
                      )}
                    >
                      <span className="font-mono font-semibold">
                        Day {Math.min(Math.max(Number.parseInt(billingCycleDay, 10) || 1, 1), 31)}
                      </span>
                      <Icon
                        name={showCyclePicker ? "expand_less" : "calendar_month"}
                        size={16}
                        className="shrink-0 text-on-surface-variant"
                      />
                    </button>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-bold tracking-wide text-on-surface-variant uppercase">
                      Period
                    </span>
                    <select
                      className="w-full rounded-xl border border-outline-variant/60 bg-surface-low px-3 py-2 text-sm focus:outline-none"
                      value={spendLimitPeriod}
                      onChange={(event) =>
                        setSpendLimitPeriod(event.target.value as AccountLimitPeriod)
                      }
                    >
                      {Object.entries(ACCOUNT_LIMIT_PERIODS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-bold tracking-wide text-on-surface-variant uppercase">
                      Alert at %
                    </span>
                    <input
                      className="w-full rounded-xl border border-outline-variant/60 bg-surface-low px-3 py-2 text-sm focus:outline-none"
                      inputMode="numeric"
                      value={alertThreshold}
                      onChange={(event) => setAlertThreshold(event.target.value)}
                    />
                  </label>
                  {showCyclePicker ? (
                    <div className="sm:col-span-3">
                      <BillingCycleCalendar
                        selectedDay={Number.parseInt(billingCycleDay, 10) || 1}
                        onSelectDay={(day) => setBillingCycleDay(String(day))}
                        referenceMillis={referenceMillis}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-2xl bg-surface-container px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">Shared with household</p>
                  <p className="text-xs text-on-surface-variant">
                    Visible to family members in shared views.
                  </p>
                </div>
                <Switch
                  label="Shared with household"
                  checked={isSharedVisible}
                  onChange={setIsSharedVisible}
                />
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-surface-container px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">Hide account</p>
                  <p className="text-xs text-on-surface-variant">
                    Hidden accounts can be revealed from the accounts page.
                  </p>
                </div>
                <Switch label="Hide account" checked={isHidden} onChange={setIsHidden} />
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
              >
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-3 border-t border-outline-variant/30 px-5 py-4">
            {editing ? (
              confirmDelete ? (
                <button
                  type="button"
                  onClick={() => {
                    void handleDelete();
                  }}
                  disabled={saving}
                  className="rounded-full bg-error px-4 py-2.5 text-sm font-bold text-on-error"
                >
                  Confirm delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete account"
                  className="flex size-11 items-center justify-center rounded-full bg-error-container text-on-error-container"
                >
                  <Icon name="delete" size={20} />
                </button>
              )
            ) : null}
            <button
              type="submit"
              disabled={saving}
              className="ml-auto flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-on-primary transition-transform hover:scale-[1.01] disabled:opacity-50"
            >
              <Icon name="check" size={18} />
              {saving ? "Saving…" : editing ? "Save changes" : "Add account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Rendered once by the shell; opens the account dialog from anywhere. */
export function AccountDialogHost() {
  const isOpen = useAccountDialogStore((state) => state.isOpen);
  const editing = useAccountDialogStore((state) => state.editing);
  const close = useAccountDialogStore((state) => state.close);
  if (!isOpen) return null;
  return <AccountDialog editing={editing} onClose={close} />;
}
