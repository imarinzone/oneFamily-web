import { categoryIconName } from "@/domain/categories";
import { formatCurrency } from "@/domain/money";
import type { ExpenseTransaction, PaymentMode } from "@/domain/models";
import { classifyLink, findOriginalExpense, rankLinkCandidates } from "@/domain/refunds";
import { useLedger, useTransactionActions } from "@/state/ledger";
import { useCategoryOptions } from "@/state/categories";
import { usePreferencesStore } from "@/state/preferences";
import { useTransactionDialogStore } from "@/state/transactionDialog";
import { Icon } from "@/ui/components/Icon";
import { SegmentedControl } from "@/ui/components/SegmentedControl";
import { Switch } from "@/ui/components/Switch";
import { cn } from "@/ui/cn";
import { fromDateInputValue, toDateInputValue } from "@/ui/transactions/dateInput";
import {
  SpaceSeparatedTagButtonsField,
} from "@/ui/transactions/TagButtonsField";
import { parseSpaceSeparatedTags } from "@/domain/tags";
import { useEffect, useState, type FormEvent } from "react";

const PAYMENT_MODES: PaymentMode[] = ["UPI", "BANK", "CARD", "WALLET", "CASH"];

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none";

const TYPE_OPTIONS = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
] as const;

const SHARING_OPTIONS = [
  { value: "shared", label: "Shared" },
  { value: "personal", label: "Personal" },
] as const;

interface TransactionDialogProps {
  editing: ExpenseTransaction | null;
  onClose: () => void;
}

export function TransactionDialog({ editing, onClose }: TransactionDialogProps) {
  const ledger = useLedger();
  const actions = useTransactionActions();
  const categoryOptions = useCategoryOptions();

  const [type, setType] = useState<"EXPENSE" | "INCOME">(editing?.type ?? "EXPENSE");
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [category, setCategory] = useState(editing?.category ?? "Groceries");
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryEmoji, setNewCategoryEmoji] = useState("");
  const addCustomCategory = usePreferencesStore((state) => state.addCustomCategory);
  const [accountName, setAccountName] = useState(
    editing?.accountName ?? ledger.accounts[0]?.name ?? "Cash",
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(editing?.paymentMode ?? "UPI");
  const [dateValue, setDateValue] = useState(() =>
    toDateInputValue(editing?.transactionDateMillis ?? Date.now()),
  );
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [tags, setTags] = useState(editing?.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [isShared, setIsShared] = useState(
    editing ? editing.visibility === "SHARED" : true,
  );
  const [excluded, setExcluded] = useState(editing?.isExcludedFromExpense ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [linkQuery, setLinkQuery] = useState("");

  const linkCandidates = editing
    ? rankLinkCandidates(editing, ledger.transactions, linkQuery).slice(0, 8)
    : [];
  const linkedOriginal = editing ? findOriginalExpense(editing, ledger.transactions) : null;
  const linkedRefunds = editing
    ? ledger.transactions.filter((tx) => editing.linkedRefundIds.includes(tx.id))
    : [];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const parsedAmount = Number.parseFloat(amount.replace(/,/g, ""));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await actions.save(
        {
          type,
          title,
          amount: parsedAmount,
          category,
          accountName,
          paymentMode,
          transactionDateMillis: fromDateInputValue(
            dateValue,
            editing?.transactionDateMillis ?? Date.now(),
          ),
          notes,
          tags: parseSpaceSeparatedTags([...tags, tagDraft].join(" ")),
          isExcludedFromExpense: excluded,
          isShared,
        },
        editing ?? undefined,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the transaction.");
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
      setError(err instanceof Error ? err.message : "Could not delete the transaction.");
      setSaving(false);
    }
  }

  async function handleLinkDuplicate(duplicate: ExpenseTransaction) {
    if (!editing || saving) return;
    setSaving(true);
    setError(null);
    try {
      await actions.linkDuplicate(editing, duplicate);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not link the transactions.");
      setSaving(false);
    }
  }

  async function handleLinkRefund(candidate: ExpenseTransaction) {
    if (!editing || saving) return;
    setSaving(true);
    setError(null);
    try {
      const refundTx =
        candidate.type === "INCOME" || candidate.category === "Refund"
          ? candidate
          : editing;
      const originalExpense = refundTx.id === editing.id ? candidate : editing;
      await actions.linkRefund(refundTx, originalExpense);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not link the refund.");
      setSaving(false);
    }
  }

  async function handleUnlinkRefund(refundTx: ExpenseTransaction) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await actions.unlinkRefund(refundTx);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not unlink the refund.");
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
        aria-labelledby="transaction-dialog-title"
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-outline-variant/40 bg-surface pb-safe shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-outline-variant/30 px-5 py-4">
          <h2 id="transaction-dialog-title" className="font-display text-lg font-bold">
            {editing ? "Edit transaction" : "Add transaction"}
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

        {ledger.source === "none" ? (
          <div className="space-y-3 px-5 py-8 text-center">
            <Icon name="lock" size={32} className="text-on-surface-variant" />
            <p className="font-display text-base font-bold">Sign in to add transactions</p>
            <p className="text-sm text-on-surface-variant">
              Use a local account or Google sign-in from the account menu.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
            >
              Close
            </button>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <SegmentedControl
                ariaLabel="Transaction type"
                options={TYPE_OPTIONS}
                value={type}
                onChange={setType}
              />

              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Amount
                </span>
                <span className="flex items-center gap-2 rounded-2xl border border-outline-variant/60 bg-surface-container px-4">
                  <span className="font-display text-lg font-bold text-on-surface-variant">
                    {ledger.currencySymbol}
                  </span>
                  <input
                    autoFocus
                    inputMode="decimal"
                    className="w-full bg-transparent py-3 font-mono text-2xl font-bold focus:outline-none"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="0.00"
                    aria-label="Amount"
                  />
                </span>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Title
                </span>
                <input
                  className={inputClass}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. BigBasket groceries"
                  maxLength={150}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                    Category
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
                      <Icon name={categoryIconName(category)} size={20} />
                    </span>
                    <input
                      className={inputClass}
                      list="transaction-category-options"
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                      placeholder="Category"
                    />
                    <datalist id="transaction-category-options">
                      {categoryOptions.map((option) => (
                        <option key={option} value={option} />
                      ))}
                    </datalist>
                    <button
                      type="button"
                      aria-label="New custom category"
                      aria-expanded={showNewCategory}
                      onClick={() => setShowNewCategory((shown) => !shown)}
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"
                    >
                      <Icon name={showNewCategory ? "expand_less" : "add"} size={18} />
                    </button>
                  </span>
                  {showNewCategory ? (
                    <span className="flex gap-2">
                      <input
                        className="w-14 shrink-0 rounded-2xl border border-outline-variant/60 bg-surface-container px-2 py-2 text-center text-sm focus:outline-none"
                        value={newCategoryEmoji}
                        onChange={(event) => setNewCategoryEmoji(event.target.value)}
                        placeholder="🙂"
                        maxLength={4}
                        aria-label="New category emoji"
                      />
                      <input
                        className={inputClass}
                        value={newCategoryName}
                        onChange={(event) => setNewCategoryName(event.target.value)}
                        placeholder="New category name"
                        maxLength={40}
                        aria-label="New category name"
                      />
                      <button
                        type="button"
                        disabled={!newCategoryName.trim()}
                        onClick={() => {
                          if (!newCategoryName.trim()) return;
                          addCustomCategory({ name: newCategoryName, emoji: newCategoryEmoji });
                          setCategory(newCategoryName.trim());
                          setNewCategoryName("");
                          setNewCategoryEmoji("");
                          setShowNewCategory(false);
                        }}
                        className="shrink-0 rounded-2xl bg-primary px-4 text-sm font-bold text-on-primary disabled:opacity-50"
                      >
                        Save
                      </button>
                    </span>
                  ) : null}
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                    Account
                  </span>
                  <select
                    className={inputClass}
                    value={accountName}
                    onChange={(event) => setAccountName(event.target.value)}
                  >
                    {ledger.accounts.length === 0 ? <option value="Cash">Cash</option> : null}
                    {ledger.accounts.map((account) => (
                      <option key={account.id} value={account.name}>
                        {account.name}
                      </option>
                    ))}
                    {accountName && !ledger.accounts.some((a) => a.name === accountName) ? (
                      <option value={accountName}>{accountName}</option>
                    ) : null}
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Payment mode
                </span>
                <div className="flex flex-wrap gap-2">
                  {PAYMENT_MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={paymentMode === mode}
                      onClick={() => setPaymentMode(mode)}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
                        paymentMode === mode
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container text-on-surface-variant hover:bg-surface-high",
                      )}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Date
                </span>
                <input
                  type="date"
                  className={inputClass}
                  value={dateValue}
                  onChange={(event) => setDateValue(event.target.value)}
                />
              </label>

              {ledger.household ? (
                <SegmentedControl
                  ariaLabel="Who can see this transaction"
                  options={SHARING_OPTIONS}
                  value={isShared ? "shared" : "personal"}
                  onChange={(value) => setIsShared(value === "shared")}
                />
              ) : null}

              <div className="flex items-center justify-between gap-4 rounded-2xl bg-surface-container px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">Exclude from expenses</p>
                  <p className="text-xs text-on-surface-variant">
                    Keeps it in the ledger without counting it in spending totals.
                  </p>
                </div>
                <Switch
                  label="Exclude from expenses"
                  checked={excluded}
                  onChange={setExcluded}
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Tags
                </span>
                <SpaceSeparatedTagButtonsField
                  tags={tags}
                  onChange={setTags}
                  draft={tagDraft}
                  onDraftChange={setTagDraft}
                />
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Notes
                </span>
                <textarea
                  className={`${inputClass} min-h-20`}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  maxLength={500}
                  placeholder="Optional details…"
                />
              </label>

              {editing && (linkedOriginal || linkedRefunds.length > 0) ? (
                <div className="space-y-2 rounded-2xl bg-tertiary-container/50 p-3">
                  <h3 className="text-xs font-bold tracking-wide text-on-tertiary-container uppercase">
                    Linked refund
                  </h3>
                  {linkedOriginal ? (
                    <div className="flex items-center gap-2 rounded-xl bg-surface-low p-2.5">
                      <Icon name="undo" size={18} className="shrink-0 text-on-surface-variant" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{linkedOriginal.title}</p>
                        <p className="truncate text-[11px] text-on-surface-variant">
                          Refund of {formatCurrency(linkedOriginal.amount, ledger.currencySymbol)} ·{" "}
                          {new Date(linkedOriginal.transactionDateMillis).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          void handleUnlinkRefund(editing);
                        }}
                        className="rounded-full bg-surface-high px-3 py-1.5 text-xs font-bold text-on-surface-variant disabled:opacity-50"
                      >
                        Unlink
                      </button>
                    </div>
                  ) : null}
                  {linkedRefunds.map((refund) => (
                    <div
                      key={refund.id}
                      className="flex items-center gap-2 rounded-xl bg-surface-low p-2.5"
                    >
                      <Icon name="payments" size={18} className="shrink-0 text-on-surface-variant" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{refund.title}</p>
                        <p className="truncate text-[11px] text-on-surface-variant">
                          Offset {formatCurrency(refund.amount, ledger.currencySymbol)} ·{" "}
                          {new Date(refund.transactionDateMillis).toLocaleDateString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          void handleUnlinkRefund(refund);
                        }}
                        className="rounded-full bg-surface-high px-3 py-1.5 text-xs font-bold text-on-surface-variant disabled:opacity-50"
                      >
                        Unlink
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {editing && showLink ? (
                <div className="space-y-2 rounded-2xl bg-surface-container p-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                      Link duplicate or refund
                    </h3>
                    <button
                      type="button"
                      aria-label="Hide link panel"
                      onClick={() => setShowLink(false)}
                      className="text-on-surface-variant hover:text-on-surface"
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>
                  <p className="text-[11px] text-on-surface-variant">
                    Same direction links as a duplicate; an opposite entry links as a refund and
                    reduces the original spend.
                  </p>
                  <input
                    className={inputClass}
                    value={linkQuery}
                    onChange={(event) => setLinkQuery(event.target.value)}
                    placeholder="Search merchant, category, amount…"
                    aria-label="Search link candidates"
                  />
                  {linkCandidates.length === 0 ? (
                    <p className="text-sm text-on-surface-variant">
                      No other transactions match this search.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {linkCandidates.map((candidate) => {
                        const kind = classifyLink(editing, candidate);
                        const isRefund = kind === "refund";
                        return (
                          <li
                            key={candidate.id}
                            className="flex items-center gap-2 rounded-xl bg-surface-low p-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">{candidate.title}</p>
                              <p className="truncate text-[11px] text-on-surface-variant">
                                {candidate.type === "INCOME" ? "Income" : "Expense"} ·{" "}
                                {candidate.category} · {candidate.accountName} ·{" "}
                                {new Date(candidate.transactionDateMillis).toLocaleDateString()}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-bold">
                              {formatCurrency(candidate.amount, ledger.currencySymbol)}
                            </span>
                            <button
                              type="button"
                              disabled={saving || kind === "already-linked"}
                              onClick={() => {
                                if (isRefund) void handleLinkRefund(candidate);
                                else void handleLinkDuplicate(candidate);
                              }}
                              className={cn(
                                "shrink-0 rounded-full px-3 py-1.5 text-xs font-bold disabled:opacity-50",
                                isRefund
                                  ? "bg-tertiary text-on-tertiary"
                                  : "bg-primary text-on-primary",
                              )}
                            >
                              {kind === "already-linked"
                                ? "Linked"
                                : isRefund
                                  ? "Link refund"
                                  : "Link duplicate"}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : null}

              {editing &&
              ((editing.rawSmsBody ?? "").trim() || (editing.linkedRawSmsMessages ?? []).length > 0) ? (
                <details className="rounded-2xl bg-surface-container p-3">
                  <summary className="cursor-pointer text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                    Linked raw SMS
                  </summary>
                  <div className="mt-2 space-y-2 text-xs">
                    {(editing.rawSmsBody ?? "").trim() ? (
                      <div className="rounded-xl bg-surface-low p-2.5">
                        <p className="text-[10px] font-semibold text-on-surface-variant">
                          {editing.rawSmsSender || "Bank SMS"}
                          {editing.rawSmsReceivedAtMillis
                            ? ` · ${new Date(editing.rawSmsReceivedAtMillis).toLocaleString()}`
                            : ""}
                        </p>
                        <p className="whitespace-pre-line">{editing.rawSmsBody}</p>
                      </div>
                    ) : null}
                    {(editing.linkedRawSmsMessages ?? []).map((raw, index) => (
                      <div key={`${index}-${raw.slice(0, 12)}`} className="rounded-xl bg-surface-low p-2.5">
                        <p className="text-[10px] font-semibold text-on-surface-variant">
                          Linked SMS {index + 1}
                        </p>
                        <p className="whitespace-pre-line">{raw}</p>
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}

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
                <button
                  type="button"
                  onClick={() => setShowLink((shown) => !shown)}
                  aria-label="Link duplicate or refund"
                  aria-expanded={showLink}
                  className="flex size-11 items-center justify-center rounded-full bg-surface-high text-on-surface-variant hover:text-on-surface"
                >
                  <Icon name="link" size={20} />
                </button>
              ) : null}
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
                    aria-label="Delete transaction"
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
                {saving ? "Saving…" : editing ? "Save changes" : "Add transaction"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/** Rendered once by the shell; opens the dialog from anywhere. */
export function TransactionDialogHost() {
  const isOpen = useTransactionDialogStore((state) => state.isOpen);
  const editing = useTransactionDialogStore((state) => state.editing);
  const close = useTransactionDialogStore((state) => state.close);
  if (!isOpen) return null;
  return <TransactionDialog editing={editing} onClose={close} />;
}
