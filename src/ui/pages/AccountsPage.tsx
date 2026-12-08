import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ACCOUNT_SECTION_ORDER,
  ACCOUNT_SECTION_TITLES,
  accountSectionType,
  computeAccountPeriodSummary,
  computeSpendLimitProgress,
  computeTotalBalance,
  type AccountSectionType,
} from "@/domain/accounts";
import { currentYearMonth, yearMonthFromMillis, compareYearMonth } from "@/domain/periods";
import { formatCurrency } from "@/domain/money";
import { useLedger } from "@/state/ledger";
import { useAccountDialogStore } from "@/state/accountDialog";
import { CreditCardRulesForAccount } from "@/ui/accounts/CreditCardRules";
import { LatestBalanceSmsLine } from "@/ui/accounts/BalanceSmsCard";
import { Icon } from "@/ui/components/Icon";
import { PageHeader } from "@/ui/components/PageHeader";
import { Switch } from "@/ui/components/Switch";
import { cn } from "@/ui/cn";

const SECTION_ICONS: Record<AccountSectionType, string> = {
  WALLET: "account_balance_wallet",
  BANK: "account_balance",
  DEBIT_CARD: "credit_card",
  CREDIT_CARD: "credit_card",
};

const TYPE_FILTERS = ["All", "Expense", "Income", "Excluded"] as const;
type TypeFilter = (typeof TYPE_FILTERS)[number];

export function AccountsPage() {
  const navigate = useNavigate();
  const ledger = useLedger();
  const openNewAccount = useAccountDialogStore((state) => state.openNew);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("All");
  const [showHidden, setShowHidden] = useState(false);
  const [referenceMillis] = useState(() => Date.now());

  const month = currentYearMonth();
  const monthTransactions = useMemo(
    () =>
      ledger.transactions.filter(
        (tx) =>
          compareYearMonth(yearMonthFromMillis(tx.transactionDateMillis), month) === 0,
      ),
    [ledger.transactions, month],
  );

  const filteredTransactions = useMemo(
    () =>
      monthTransactions.filter((tx) => {
        const income = tx.type === "INCOME" || tx.category === "Salary & Income";
        switch (typeFilter) {
          case "Expense":
            return !income && !tx.isExcludedFromExpense;
          case "Income":
            return income && !tx.isExcludedFromExpense;
          case "Excluded":
            return tx.isExcludedFromExpense;
          default:
            return true;
        }
      }),
    [monthTransactions, typeFilter],
  );

  const visibleAccounts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return ledger.accounts
      .filter((account) => showHidden || !account.isHidden)
      .filter(
        (account) =>
          !query ||
          account.name.toLowerCase().includes(query) ||
          account.bankName.toLowerCase().includes(query) ||
          account.lastFourDigits.includes(query),
      );
  }, [ledger.accounts, search, showHidden]);

  const grouped = useMemo(
    () =>
      ACCOUNT_SECTION_ORDER.map((section) => ({
        section,
        accounts: visibleAccounts.filter((account) => accountSectionType(account) === section),
      })).filter((group) => group.accounts.length > 0),
    [visibleAccounts],
  );

  const totalBalance = useMemo(() => computeTotalBalance(visibleAccounts), [visibleAccounts]);
  const hiddenCount = ledger.accounts.filter((account) => account.isHidden).length;

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle="Wallets, bank accounts, debit cards, and credit cards in one place."
        action={
          <button
            type="button"
            aria-label="Add account"
            onClick={openNewAccount}
            className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary"
          >
            <Icon name="add" size={18} />
            <span className="hidden sm:inline">Account</span>
          </button>
        }
      />

      <div className="space-y-4">
        <div className="rounded-3xl border border-outline-variant/40 bg-surface-low p-5">
          <p className="text-[10px] font-bold tracking-[0.18em] text-on-surface-variant uppercase">
            Total balance · wallets & bank
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold tracking-tight">
            {formatCurrency(totalBalance, ledger.currencySymbol)}
          </p>
          <p className="text-xs text-on-surface-variant">
            Across {visibleAccounts.length}{" "}
            {visibleAccounts.length === 1 ? "account" : "accounts"} · credit cards are kept
            separate
          </p>
        </div>

        <label className="flex items-center gap-2 rounded-full border border-outline-variant/50 bg-surface-low px-4 py-2.5">
          <Icon name="search" size={20} className="text-on-surface-variant" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search accounts…"
            aria-label="Search accounts"
            className="w-full bg-transparent text-sm placeholder:text-on-surface-variant/60 focus:outline-none"
          />
        </label>

        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {TYPE_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              aria-pressed={typeFilter === filter}
              onClick={() => setTypeFilter(filter)}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                typeFilter === filter
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant/50 bg-surface-low text-on-surface-variant hover:bg-surface-high",
              )}
            >
              {filter}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-surface-container px-4 py-2.5">
          <span className="flex items-center gap-2 text-sm text-on-surface-variant">
            <Icon name="visibility_off" size={18} />
            Show hidden accounts {hiddenCount > 0 ? `(${hiddenCount})` : ""}
          </span>
          <Switch
            label="Show hidden accounts"
            checked={showHidden}
            onChange={setShowHidden}
          />
        </div>

        {grouped.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-outline-variant px-6 py-12 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
              <Icon name="account_balance" size={26} />
            </span>
            <p className="font-display font-bold">No accounts yet</p>
            <p className="max-w-xs text-sm text-on-surface-variant">
              Add a wallet, bank account, or card to start tracking balances.
            </p>
            <button
              type="button"
              onClick={openNewAccount}
              className="mt-1 rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary"
            >
              Add your first account
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map((group) => (
              <section key={group.section} className="space-y-2">
                <h2 className="px-1 text-[11px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
                  {ACCOUNT_SECTION_TITLES[group.section]}
                </h2>
                {group.accounts.map((account) => {
                  const monthSummary = computeAccountPeriodSummary(filteredTransactions, account.name);
                  const limit = computeSpendLimitProgress(
                    account,
                    ledger.transactions,
                    referenceMillis,
                  );
                  return (
                    <button
                      key={account.id}
                      type="button"
                      onClick={() => {
                        void navigate(`/accounts/${account.id}`);
                      }}
                      className="w-full rounded-2xl border border-outline-variant/40 bg-surface-low p-4 text-left transition-colors hover:bg-surface-container"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
                          <Icon name={SECTION_ICONS[accountSectionType(account)]} size={22} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold">{account.name}</span>
                            {account.isHidden ? (
                              <Icon name="visibility_off" size={14} className="text-on-surface-variant" />
                            ) : null}
                          </span>
                          <span className="block truncate text-xs text-on-surface-variant">
                            {[account.bankName, account.lastFourDigits ? `•••• ${account.lastFourDigits}` : ""]
                              .filter(Boolean)
                              .join(" · ") || "No bank details"}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block font-mono text-sm font-bold">
                            {formatCurrency(account.balance, ledger.currencySymbol)}
                          </span>
                          <span className="text-[9px] font-bold tracking-wide text-on-surface-variant uppercase">
                            {account.accountType.replace("_", " ")}
                          </span>
                        </span>
                      </div>

                      {limit.limit > 0 ? (
                        <div className="mt-3 space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-on-surface-variant">
                            <span>Cycle spend</span>
                            <span className="font-mono">
                              {formatCurrency(limit.spent, ledger.currencySymbol)} /{" "}
                              {formatCurrency(limit.limit, ledger.currencySymbol)}
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-surface-high">
                            <div
                              className={cn(
                                "h-full rounded-full",
                                limit.percent >= 100
                                  ? "bg-danger"
                                  : limit.percent >= account.alertThresholdPercent
                                    ? "bg-warning"
                                    : "bg-success",
                              )}
                              style={{ width: `${Math.min(limit.percent, 100)}%` }}
                            />
                          </div>
                        </div>
                      ) : null}

                      {accountSectionType(account) === "CREDIT_CARD" ? (
                        <span className="mt-2 block">
                          <CreditCardRulesForAccount
                            account={account}
                            currencySymbol={ledger.currencySymbol}
                          />
                        </span>
                      ) : null}
                      <LatestBalanceSmsLine account={account} />

                      <div className="mt-3 flex items-center justify-between border-t border-dashed border-outline-variant/50 pt-2 text-[11px] text-on-surface-variant">
                        <span>
                          {monthSummary.count} {monthSummary.count === 1 ? "entry" : "entries"} this
                          month · {formatCurrency(monthSummary.spent, ledger.currencySymbol)} out
                        </span>
                        <span className="flex items-center gap-0.5 font-semibold text-primary">
                          Open
                          <Icon name="chevron_right" size={15} />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
