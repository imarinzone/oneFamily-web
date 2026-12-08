import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  compareYearMonth,
  currentYearMonth,
  formatYearMonthDisplay,
  yearMonthFromMillis,
} from "@/domain/periods";
import { computeMonthlySummary, groupTransactionsByDay } from "@/domain/ledger";
import { formatCurrency } from "@/domain/money";
import { useHouseholdActions, useLedger } from "@/state/ledger";
import { useCloudDataStore } from "@/state/cloudData";import { useTransactionDialogStore } from "@/state/transactionDialog";
import { AnalyticsSection } from "@/ui/analytics/AnalyticsSection";
import { BudgetSheet } from "@/ui/budgets/BudgetSheet";
import { BudgetsSection } from "@/ui/budgets/BudgetsSection";
import { AccountsStrip } from "@/ui/components/AccountsStrip";
import { EmptyState } from "@/ui/components/EmptyState";
import { Icon } from "@/ui/components/Icon";
import { MonthPeriodSelector } from "@/ui/components/MonthPeriodSelector";
import { PageHeader } from "@/ui/components/PageHeader";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { SummaryHeroCard } from "@/ui/components/SummaryHeroCard";
import { TransactionCard } from "@/ui/components/TransactionCard";
import { cn } from "@/ui/cn";
import { formatDayLabel } from "@/ui/format";
import { BillsAndRemindersCard } from "@/ui/home/BillsAndRemindersCard";

const HOME_VIEW_OPTIONS = [
  { value: "overview", label: "Overview" },
  { value: "analysis", label: "Analysis" },
] as const;

const SCOPE_OPTIONS = [
  { value: "household", label: "Household" },
  { value: "personal", label: "Personal" },
] as const;

type HomeView = (typeof HOME_VIEW_OPTIONS)[number]["value"];

export function HomePage() {
  const ledger = useLedger();
  const [period, setPeriod] = useState(currentYearMonth);
  const [view, setView] = useState<HomeView>("overview");
  const [showBudgetSheet, setShowBudgetSheet] = useState(false);
  const [scope, setScope] = useState<"household" | "personal">("household");
  const [memberFilter, setMemberFilter] = useState("all");
  const openNew = useTransactionDialogStore((state) => state.openNew);
  const openEdit = useTransactionDialogStore((state) => state.openEdit);
  const pendingInvites = useCloudDataStore((state) => state.pendingInvites);
  const householdActions = useHouseholdActions();
  const inviteBanners = pendingInvites.filter(
    (invite) => ledger.userId && !invite.memberUids.includes(ledger.userId),
  );

  const effectiveScope = ledger.household ? scope : "personal";

  const scopedTransactions = useMemo(
    () =>
      ledger.transactions.filter((tx) =>
        effectiveScope === "household"
          ? tx.visibility === "SHARED"
          : tx.visibility === "PERSONAL",
      ),
    [ledger.transactions, effectiveScope],
  );

  const memberOptions = useMemo(() => {
    if (!ledger.household) return [];
    const rows = new Map<string, string>();
    const household = ledger.household;
    for (const uid of household.memberUids) {
      if (!uid) continue;
      const isSelf = uid === ledger.userId;
      const name = isSelf
        ? "You"
        : household.memberNames[uid] ||
          household.memberEmails[uid]?.split("@")[0] ||
          "Family member";
      rows.set(uid, name);
    }
    return [...rows.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => (a.name === "You" ? -1 : b.name === "You" ? 1 : a.name.localeCompare(b.name)));
  }, [ledger.household, ledger.userId]);

  const activeMember = memberOptions.some((option) => option.id === memberFilter)
    ? memberFilter
    : "all";

  const filteredTransactions = useMemo(
    () =>
      activeMember === "all"
        ? scopedTransactions
        : scopedTransactions.filter((tx) => tx.userId === activeMember),
    [scopedTransactions, activeMember],
  );

  const monthTransactions = useMemo(
    () =>
      filteredTransactions.filter(
        (tx) =>
          compareYearMonth(yearMonthFromMillis(tx.transactionDateMillis), period) === 0,
      ),
    [filteredTransactions, period],
  );
  const summary = useMemo(() => computeMonthlySummary(monthTransactions), [monthTransactions]);
  const groups = useMemo(() => groupTransactionsByDay(monthTransactions), [monthTransactions]);
  const budgetLimit =
    effectiveScope === "household" && ledger.household
      ? ledger.household.monthlyBudgetLimit
      : ledger.profile?.personalMonthlyBudget || 0;

  return (
    <div>
      <PageHeader
        eyebrow="One Family"
        title="Home"
        subtitle={
          ledger.household
            ? `${ledger.household.name} · household ledger`
            : "Your household ledger, budgets, and accounts at a glance."
        }
      />

      <div className="space-y-4">
        {inviteBanners.map((invite) => (
          <div
            key={invite.id}
            className="flex items-center gap-3 rounded-2xl bg-tertiary-container px-4 py-3 text-on-tertiary-container"
          >
            <Icon name="mark_email_unread" size={22} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">You're invited to {invite.name}</p>
              <p className="text-xs opacity-80">Join with code {invite.joinCode}</p>
            </div>
            <button
              type="button"
              onClick={() => void householdActions.join(invite.joinCode)}
              className="shrink-0 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-on-primary"
            >
              Join
            </button>
          </div>
        ))}
        <MonthPeriodSelector period={period} onChange={setPeriod} />
        {ledger.household ? (
          <SegmentedControl
            ariaLabel="Ledger scope"
            options={SCOPE_OPTIONS}
            value={effectiveScope}
            onChange={(value) => {
              setScope(value);
              setMemberFilter("all");
            }}
          />
        ) : null}
        {ledger.household && memberOptions.length > 1 ? (
          <div
            aria-label="Family member filter"
            className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"
          >
            <button
              type="button"
              aria-pressed={activeMember === "all"}
              onClick={() => setMemberFilter("all")}
              className={cn(
                "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                activeMember === "all"
                  ? "bg-primary text-on-primary"
                  : "border border-outline-variant/50 bg-surface-low text-on-surface-variant hover:bg-surface-high",
              )}
            >
              All members
            </button>
            {memberOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={activeMember === option.id}
                onClick={() => setMemberFilter(option.id)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                  activeMember === option.id
                    ? "bg-primary text-on-primary"
                    : "border border-outline-variant/50 bg-surface-low text-on-surface-variant hover:bg-surface-high",
                )}
              >
                {option.name}
              </button>
            ))}
          </div>
        ) : null}
        <SegmentedControl
          ariaLabel="Home view"
          options={HOME_VIEW_OPTIONS}
          value={view}
          onChange={setView}
        />

        {view === "analysis" ? (
          <AnalyticsSection period={period} transactions={filteredTransactions} />
        ) : (
          <>
            <SummaryHeroCard
              summary={summary}
              currencySymbol={ledger.currencySymbol}
              periodLabel={formatYearMonthDisplay(period)}
              budgetLimit={budgetLimit}
            />
            <AccountsStrip accounts={ledger.accounts} currencySymbol={ledger.currencySymbol} />
            {ledger.source !== "none" ? (
              <BillsAndRemindersCard
                accounts={ledger.accounts}
                transactions={filteredTransactions}
                currencySymbol={ledger.currencySymbol}
              />
            ) : null}
            {ledger.source !== "none" ? (
              <BudgetsSection
                budgets={ledger.budgets}
                transactions={filteredTransactions}
                currencySymbol={ledger.currencySymbol}
                overallLimit={budgetLimit}
                period={period}
                onManage={() => setShowBudgetSheet(true)}
              />
            ) : null}
          </>
        )}
      </div>

      {view === "overview" ? (
        <section className="mt-6" aria-label="Transactions">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Transactions</h2>
          <Link
            to="/transactions/all"
            className="flex items-center gap-0.5 text-sm font-semibold text-primary hover:underline"
          >
            View all
            <Icon name="chevron_right" size={18} />
          </Link>
        </div>

        {ledger.loading ? (
          <div className="animate-pulse space-y-2">
            <div className="h-16 rounded-2xl bg-surface-container" />
            <div className="h-16 rounded-2xl bg-surface-container" />
          </div>
        ) : groups.length === 0 ? (
          ledger.source === "none" ? (
            <EmptyState
              icon="lock"
              title="Sign in to see your ledger"
              description="Use Google sign-in to load the same data as your Android app, or create a local account."
            />
          ) : (
            <EmptyState
              icon="receipt_long"
              title={`Nothing in ${formatYearMonthDisplay(period)}`}
              description="Add a transaction or switch to another month to see your history."
            />
          )
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <div key={group.dayStartMillis} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-[11px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
                    {formatDayLabel(group.dayStartMillis)}
                  </h3>
                  <span className="font-mono text-[11px] text-on-surface-variant">
                    {group.expenseTotal > 0 ? `−${formatCurrency(group.expenseTotal, ledger.currencySymbol)}` : ""}
                    {group.expenseTotal > 0 && group.incomeTotal > 0 ? " · " : ""}
                    {group.incomeTotal > 0 ? `+${formatCurrency(group.incomeTotal, ledger.currencySymbol)}` : ""}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {group.transactions.map((tx) => (
                    <TransactionCard
                      key={tx.id}
                      tx={tx}
                      currencySymbol={ledger.currencySymbol}
                      onClick={openEdit}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        </section>
      ) : null}

      {ledger.source !== "none" ? (
        <button
          type="button"
          onClick={openNew}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-on-primary transition-transform hover:scale-[1.01]"
        >
          <Icon name="add" size={20} />
          Add a transaction
        </button>
      ) : null}

      {showBudgetSheet ? <BudgetSheet onClose={() => setShowBudgetSheet(false)} /> : null}
    </div>
  );
}
