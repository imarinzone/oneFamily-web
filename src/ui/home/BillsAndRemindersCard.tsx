import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { isIncomeTransaction } from "@/domain/ledger";
import { formatCurrency } from "@/domain/money";
import type { BillReminder, ExpenseTransaction, FinancialAccount } from "@/domain/models";
import { usePreferencesStore } from "@/state/preferences";
import { Icon } from "@/ui/components/Icon";
import { cn } from "@/ui/cn";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-2.5 text-sm focus:border-primary focus:outline-none";

const BILL_CATEGORIES = new Set(["Bills & Utilities", "Rent & Housing"]);

function dueLabel(dueDay: number, today: number): string {
  const diff = dueDay >= today ? dueDay - today : 30 - today + dueDay;
  return diff === 0 ? "Due today" : `in ${diff}d`;
}

function dayOf(millis: number): number {
  return new Date(millis).getDate();
}

interface BillsAndRemindersCardProps {
  accounts: FinancialAccount[];
  transactions: ExpenseTransaction[];
  currencySymbol: string;
}

/** Home card: credit-card cycles, saved bill reminders, and auto-detected recurring bills. */
export function BillsAndRemindersCard({
  accounts,
  transactions,
  currencySymbol,
}: BillsAndRemindersCardProps) {
  const reminders = usePreferencesStore((state) => state.billReminders);
  const addBillReminder = usePreferencesStore((state) => state.addBillReminder);
  const removeBillReminder = usePreferencesStore((state) => state.removeBillReminder);

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDay, setDueDay] = useState(1);

  const today = new Date().getDate();

  const cardAccounts = useMemo(
    () =>
      accounts.filter(
        (account) =>
          !account.isHidden &&
          (account.accountType === "CREDIT_CARD" || account.billingCycleDay > 1),
      ),
    [accounts],
  );

  const autoBills = useMemo(() => {
    const savedTitles = new Set(reminders.map((row) => row.title.trim().toLowerCase()));
    const seen = new Set<string>();
    return transactions
      .filter(
        (tx) =>
          !tx.isExcludedFromExpense &&
          !isIncomeTransaction(tx) &&
          BILL_CATEGORIES.has(tx.category) &&
          !savedTitles.has(tx.title.trim().toLowerCase()),
      )
      .sort((a, b) => b.transactionDateMillis - a.transactionDateMillis)
      .filter((tx) => {
        const key = tx.title.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 4);
  }, [transactions, reminders]);

  const rowCount = cardAccounts.length + reminders.length + autoBills.length;

  function submitReminder(event: FormEvent) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const reminder: BillReminder = {
      id: crypto.randomUUID(),
      title: cleanTitle,
      amount: Number.parseFloat(amount.replace(/,/g, "")) || 0,
      dueDayOfMonth: Math.min(Math.max(dueDay, 1), 31),
      category: "Bills & Utilities",
      accountName: "",
      isPaidCurrentCycle: false,
    };
    addBillReminder(reminder);
    setTitle("");
    setAmount("");
    setDueDay(1);
    setShowAdd(false);
  }

  return (
    <section
      aria-label="Bills and reminders"
      className="rounded-3xl border border-outline-variant/40 bg-surface-low p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-bold">
          <Icon name="event_note" size={17} className="text-tertiary" />
          Bills &amp; reminders
        </h2>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1 rounded-full bg-secondary-container px-3 py-1 text-xs font-bold text-on-secondary-container"
        >
          <Icon name="add" size={14} />
          Add
        </button>
      </div>

      {rowCount === 0 ? (
        <p className="text-sm text-on-surface-variant">
          Add a monthly bill reminder, or log a Bills &amp; Utilities expense to see it here.
        </p>
      ) : (
        <ul className="divide-y divide-outline-variant/40">
          {cardAccounts.map((account) => (
            <li key={`card-${account.id}`}>
              <Link
                to={`/accounts/${account.id}`}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{account.name}</span>
                  <span className="block truncate text-[11px] text-on-surface-variant">
                    Card cycle day {account.billingCycleDay} ·{" "}
                    {account.lastFourDigits ? `•••• ${account.lastFourDigits}` : "credit card"}
                  </span>
                </span>
                <Icon name="chevron_right" size={18} className="shrink-0 text-on-surface-variant" />
              </Link>
            </li>
          ))}

          {reminders.map((reminder) => (
            <li key={reminder.id} className="flex items-center justify-between gap-2 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{reminder.title}</span>
                <span className="block text-[11px] text-on-surface-variant">
                  Due day {reminder.dueDayOfMonth} · {dueLabel(reminder.dueDayOfMonth, today)}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {reminder.amount > 0 ? (
                  <span className="font-mono text-sm font-bold">
                    {formatCurrency(reminder.amount, currencySymbol)}
                  </span>
                ) : null}
                <button
                  type="button"
                  aria-label={`Delete reminder ${reminder.title}`}
                  onClick={() => removeBillReminder(reminder.id)}
                  className="flex size-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high hover:text-error"
                >
                  <Icon name="delete" size={16} />
                </button>
              </span>
            </li>
          ))}

          {autoBills.map((bill) => (
            <li key={`auto-${bill.id}`} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{bill.title}</span>
                <span className="block truncate text-[11px] text-on-surface-variant">
                  {bill.category} · day {dayOf(bill.transactionDateMillis)} · auto-detected
                </span>
              </span>
              <span className="shrink-0 font-mono text-sm font-bold">
                {formatCurrency(bill.amount, currencySymbol)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {showAdd ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowAdd(false);
          }}
          role="presentation"
        >
          <form
            onSubmit={submitReminder}
            role="dialog"
            aria-modal="true"
            aria-labelledby="bill-reminder-title"
            className="w-full max-w-md space-y-3 rounded-t-3xl border border-outline-variant/40 bg-surface p-5 pb-safe shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="bill-reminder-title" className="font-display text-lg font-bold">
                Add bill reminder
              </h2>
              <button
                type="button"
                aria-label="Close bill reminder"
                onClick={() => setShowAdd(false)}
                className="flex size-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
              >
                <Icon name="close" size={20} />
              </button>
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Bill name
              </span>
              <input
                autoFocus
                className={inputClass}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Electricity"
                maxLength={80}
                aria-label="Bill name"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Amount
                </span>
                <input
                  inputMode="decimal"
                  className={inputClass}
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00"
                  aria-label="Bill amount"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Due day
                </span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  className={inputClass}
                  value={dueDay}
                  onChange={(event) => setDueDay(Number.parseInt(event.target.value, 10) || 1)}
                  aria-label="Due day of month"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={!title.trim()}
              className={cn(
                "w-full rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary",
                !title.trim() && "opacity-50",
              )}
            >
              Save reminder
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
