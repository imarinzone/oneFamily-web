import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  accountSectionType,
  computeAccountPeriodSummary,
  computeBillingCycleBoundsForOffset,
  computeSpendLimitProgress,
  formatBillingCycleRange,
  formatLimitPeriodLabel,
} from "@/domain/accounts";
import {
  compareYearMonth,
  currentYearMonth,
  formatYearMonthDisplay,
  yearMonthFromMillis,
} from "@/domain/periods";
import { formatCurrency } from "@/domain/money";
import { useAccountActions, useLedger } from "@/state/ledger";
import { useAccountDialogStore } from "@/state/accountDialog";
import { useTransactionDialogStore } from "@/state/transactionDialog";
import { CreditCardRulesSection } from "@/ui/accounts/CreditCardRules";
import { BalanceSmsCard } from "@/ui/accounts/BalanceSmsCard";
import { EmptyState } from "@/ui/components/EmptyState";
import { Icon } from "@/ui/components/Icon";
import { LiquidTankOverlay } from "@/ui/components/LiquidTankOverlay";
import { MonthPeriodSelector } from "@/ui/components/MonthPeriodSelector";
import { TransactionCard } from "@/ui/components/TransactionCard";
import { cn } from "@/ui/cn";

const SECTION_ICONS: Record<string, string> = {
  WALLET: "account_balance_wallet",
  BANK: "account_balance",
  DEBIT_CARD: "credit_card",
  CREDIT_CARD: "credit_card",
};

function MetricTile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-surface-container px-3 py-3">
      <p className="text-[10px] font-bold tracking-[0.12em] text-on-surface-variant uppercase">
        {label}
      </p>
      <p className={cn("mt-0.5 font-mono text-sm font-bold", tone)}>{value}</p>
    </div>
  );
}

export function AccountDetailPage() {
  const { accountId } = useParams();
  const navigate = useNavigate();
  const ledger = useLedger();
  const actions = useAccountActions();
  const openEditAccount = useAccountDialogStore((state) => state.openEdit);
  const openEditTransaction = useTransactionDialogStore((state) => state.openEdit);

  const [month, setMonth] = useState(currentYearMonth);
  const [cycleOffset, setCycleOffset] = useState(0);
  const [referenceMillis] = useState(() => Date.now());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const account = ledger.accounts.find((row) => row.id === accountId);
  const usesCycle = account
    ? accountSectionType(account) === "CREDIT_CARD" || account.billingCycleDay > 1
    : false;

  const { periodTransactions, periodLabel } = useMemo(() => {
    if (!account) return { periodTransactions: [], periodLabel: "" };
    if (usesCycle) {
      const [start, end] = computeBillingCycleBoundsForOffset(
        account.billingCycleDay,
        cycleOffset,
        referenceMillis,
      );
      return {
        periodTransactions: ledger.transactions.filter(
          (tx) =>
            tx.accountName === account.name &&
            tx.transactionDateMillis >= start &&
            tx.transactionDateMillis <= end,
        ),
        periodLabel: formatBillingCycleRange(
          account.billingCycleDay,
          cycleOffset,
          referenceMillis,
          true,
        ),
      };
    }
    return {
      periodTransactions: ledger.transactions.filter(
        (tx) =>
          tx.accountName === account.name &&
          compareYearMonth(yearMonthFromMillis(tx.transactionDateMillis), month) === 0,
      ),
      periodLabel: formatYearMonthDisplay(month),
    };
  }, [account, usesCycle, cycleOffset, referenceMillis, ledger.transactions, month]);

  const summary = useMemo(
    () => computeAccountPeriodSummary(periodTransactions, account?.name ?? ""),
    [periodTransactions, account],
  );
  const limit = useMemo(
    () => (account ? computeSpendLimitProgress(account, ledger.transactions, referenceMillis) : null),
    [account, ledger.transactions, referenceMillis],
  );

  if (!account) {
    return (
      <div>
        <Link
          to="/accounts"
          className="mt-6 mb-2 inline-flex items-center gap-1 text-sm font-semibold text-on-surface-variant hover:text-on-surface"
        >
          <Icon name="arrow_back" size={18} />
          All accounts
        </Link>
        <EmptyState
          icon="search_off"
          title="Account not found"
          description="It may have been deleted on this or another device."
        />
      </div>
    );
  }

  const section = accountSectionType(account);
  const targetAccount = account;

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await actions.remove(targetAccount);
      void navigate("/accounts");
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete the account.");
      setDeleting(false);
    }
  }

  return (
    <div>
      <Link
        to="/accounts"
        className="mt-6 mb-2 inline-flex items-center gap-1 text-sm font-semibold text-on-surface-variant hover:text-on-surface"
      >
        <Icon name="arrow_back" size={18} />
        All accounts
      </Link>

      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-3xl border border-outline-variant/40 bg-surface-low p-5">
          <div className="absolute -top-12 -right-10 size-36 rounded-full bg-primary-container/60 blur-2xl" />
          <div className="relative flex items-start gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
              <Icon name={SECTION_ICONS[section]} size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-xl font-bold">{account.name}</h1>
              <p className="truncate text-sm text-on-surface-variant">
                {[account.bankName, account.lastFourDigits ? `•••• ${account.lastFourDigits}` : ""]
                  .filter(Boolean)
                  .join(" · ") || "No bank details"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openEditAccount(account)}
              aria-label="Edit account"
              className="flex size-9 items-center justify-center rounded-full bg-surface-high text-on-surface-variant hover:text-on-surface"
            >
              <Icon name="edit" size={18} />
            </button>
          </div>
          <p className="relative mt-4 text-[10px] font-bold tracking-[0.18em] text-on-surface-variant uppercase">
            Balance
          </p>
          <p className="relative font-display text-3xl font-extrabold tracking-tight">
            {formatCurrency(account.balance, ledger.currencySymbol)}
          </p>
        </div>

        {usesCycle ? (
          <div className="flex items-center justify-between gap-2 rounded-full border border-outline-variant/50 bg-surface-low p-1.5">
            <button
              type="button"
              aria-label="Previous cycle"
              onClick={() => setCycleOffset((offset) => offset - 1)}
              className="flex size-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
            >
              <Icon name="chevron_left" size={22} />
            </button>
            <button
              type="button"
              onClick={() => setCycleOffset(0)}
              className="flex flex-col items-center px-3"
            >
              <span className="text-sm font-bold">{periodLabel}</span>
              <span className="text-[9px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
                {cycleOffset === 0 ? "Current cycle" : "Back to current"}
              </span>
            </button>
            <button
              type="button"
              aria-label="Next cycle"
              onClick={() => setCycleOffset((offset) => offset + 1)}
              className="flex size-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
            >
              <Icon name="chevron_right" size={22} />
            </button>
          </div>
        ) : (
          <MonthPeriodSelector period={month} onChange={setMonth} />
        )}

        <div className="grid grid-cols-2 gap-2">
          <MetricTile label="Spent" value={formatCurrency(summary.spent, ledger.currencySymbol)} />
          <MetricTile
            label="Received"
            value={formatCurrency(summary.received, ledger.currencySymbol)}
            tone="text-success"
          />
          <MetricTile
            label="Net"
            value={`${summary.net >= 0 ? "+" : "−"}${formatCurrency(Math.abs(summary.net), ledger.currencySymbol)}`}
            tone={summary.net >= 0 ? "text-success" : "text-danger"}
          />
          <MetricTile label="Entries" value={`${summary.count}`} />
        </div>

        {limit && limit.limit > 0 ? (
          <div className="relative overflow-hidden rounded-3xl border border-outline-variant/40 bg-surface-low p-5">
            <LiquidTankOverlay
              fillFraction={limit.percent / 100}
              isOverLimit={limit.percent >= 100}
              isNearAlert={limit.percent >= account.alertThresholdPercent}
            />
            <div className="relative">
            <div className="flex items-center justify-between text-sm">
              <span className="font-display font-bold">Spend limit</span>
              <span
                className={cn(
                  "font-mono text-sm font-bold",
                  limit.percent >= 100
                    ? "text-danger"
                    : limit.percent >= account.alertThresholdPercent
                      ? "text-warning"
                      : "text-success",
                )}
              >
                {Math.round(limit.percent)}%
              </span>
            </div>
            <p className="mt-0.5 text-xs text-on-surface-variant">
              {formatLimitPeriodLabel(account, referenceMillis)}
            </p>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-high">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  limit.percent >= 100
                    ? "bg-danger"
                    : limit.percent >= account.alertThresholdPercent
                      ? "bg-warning"
                      : "bg-success",
                )}
                style={{ width: `${Math.min(limit.percent, 100)}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-xs text-on-surface-variant">
              {formatCurrency(limit.spent, ledger.currencySymbol)} of{" "}
              {formatCurrency(limit.limit, ledger.currencySymbol)} · alert at{" "}
              {account.alertThresholdPercent}%
            </p>
            </div>
          </div>
        ) : null}

        <BalanceSmsCard account={targetAccount} />

        {section === "CREDIT_CARD" ? <CreditCardRulesSection card={targetAccount} /> : null}

        <section className="space-y-2">
          <h2 className="px-1 text-[11px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
            Transactions · {periodLabel}
          </h2>
          {periodTransactions.length === 0 ? (
            <EmptyState
              icon="receipt_long"
              title="No transactions in this period"
              description="Entries using this account will appear here."
            />
          ) : (
            <div className="space-y-1.5">
              {periodTransactions
                .slice()
                .sort((a, b) => b.transactionDateMillis - a.transactionDateMillis)
                .map((tx) => (
                  <TransactionCard
                    key={tx.id}
                    tx={tx}
                    currencySymbol={ledger.currencySymbol}
                    onClick={openEditTransaction}
                  />
                ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-error/30 bg-error-container/30 p-5">
          <h2 className="font-display text-sm font-bold text-on-error-container">Danger zone</h2>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Deleting an account does not delete its transactions.
          </p>
          {deleteError ? <p className="mt-2 text-sm text-danger">{deleteError}</p> : null}
          <button
            type="button"
            onClick={() => {
              if (confirmDelete) {
                void handleDelete();
              } else {
                setConfirmDelete(true);
              }
            }}
            disabled={deleting}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-error-container px-4 py-2 text-sm font-bold text-on-error-container disabled:opacity-50"
          >
            <Icon name="delete" size={18} />
            {deleting ? "Deleting…" : confirmDelete ? "Confirm delete account" : "Delete account"}
          </button>
        </section>
      </div>
    </div>
  );
}
