import { useState } from "react";
import { parseBankSms, type ParsedSmsTransaction } from "@/domain/smsParser";
import { formatCurrency } from "@/domain/money";
import { formatShortDate } from "@/domain/periods";
import { useLedger, useTransactionActions } from "@/state/ledger";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-3 text-sm focus:border-primary focus:outline-none";

export function SmsSyncSettings() {
  const ledger = useLedger();
  const actions = useTransactionActions();
  const [body, setBody] = useState("");
  const [parsed, setParsed] = useState<ParsedSmsTransaction | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function handleParse() {
    const result = parseBankSms(body);
    if (!result) {
      setParsed(null);
      setParseError("No amount found. Paste a full bank or UPI SMS alert.");
      return;
    }
    setParseError(null);
    setSavedMessage(null);
    setParsed(result);
  }

  async function handleSave() {
    if (!parsed || busy) return;
    setBusy(true);
    setParseError(null);
    try {
      await actions.save({
        type: parsed.type,
        title: parsed.merchant || `${parsed.bankName || "Bank"} transaction`,
        amount: parsed.amount,
        category: parsed.type === "INCOME" ? "Salary & Income" : "Unknown",
        accountName: parsed.bankName || "Cash",
        paymentMode: "UPI",
        transactionDateMillis: parsed.dateMillis,
        notes: `From SMS: ${parsed.rawBody.slice(0, 200)}`,
        tags: ["sms-import"],
        isExcludedFromExpense: false,
        isShared: Boolean(ledger.household),
      });
      setSavedMessage("Transaction added to your ledger.");
      setParsed(null);
      setBody("");
    } catch (error) {
      setParseError(error instanceof Error ? error.message : "Could not save the transaction.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="sms" size={22} />
          </span>
          <div>
            <h2 className="font-display text-base font-bold">SMS sync runs on Android</h2>
            <p className="text-sm text-on-surface-variant">
              Your Android app reads bank & UPI alerts and syncs them here through Firebase.
            </p>
          </div>
        </div>
        <ul className="space-y-1.5 text-sm text-on-surface-variant">
          <li className="flex items-center gap-2">
            <Icon name="check" size={16} className="text-success" />
            Synced transactions appear in Home and Transactions automatically.
          </li>
          <li className="flex items-center gap-2">
            <Icon name="check" size={16} className="text-success" />
            Paste an alert below to import it manually on the web.
          </li>
          <li className="flex items-center gap-2">
            <Icon name="info" size={16} />
            Browsers cannot read your SMS inbox - that stays Android-only.
          </li>
        </ul>
      </Card>

      <Card className="space-y-3 p-5">
        <div>
          <h2 className="font-display text-base font-bold">Parse a bank SMS</h2>
          <p className="text-sm text-on-surface-variant">
            Paste the full message. Nothing is sent anywhere - parsing happens in your browser.
          </p>
        </div>
        <textarea
          className={`${inputClass} min-h-28 font-mono text-xs`}
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            setParsed(null);
            setParseError(null);
          }}
          placeholder="Dear Customer, Rs.1,234.50 debited from A/c XX1234 on 05-01-26 to VPA swiggy@axisbank. Ref 123456789012."
          aria-label="SMS body"
        />
        <button
          type="button"
          onClick={handleParse}
          disabled={!body.trim()}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
        >
          Parse message
        </button>

        {parseError ? (
          <p
            role="alert"
            className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
          >
            {parseError}
          </p>
        ) : null}
        {savedMessage ? (
          <p className="rounded-2xl bg-success/15 px-4 py-2.5 text-sm font-medium text-success">
            {savedMessage}
          </p>
        ) : null}

        {parsed ? (
          <div className="space-y-3 rounded-2xl bg-surface-container p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Parsed
              </span>
              <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-[10px] font-bold text-on-primary-container uppercase">
                {parsed.type === "INCOME" ? "Income" : "Expense"}
              </span>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-on-surface-variant">Amount</dt>
              <dd className="font-mono font-bold">
                {formatCurrency(parsed.amount, ledger.currencySymbol)}
              </dd>
              <dt className="text-on-surface-variant">Bank</dt>
              <dd>{parsed.bankName || "Unknown"}</dd>
              <dt className="text-on-surface-variant">Merchant</dt>
              <dd className="truncate">{parsed.merchant || "Unknown"}</dd>
              <dt className="text-on-surface-variant">Date</dt>
              <dd>{formatShortDate(parsed.dateMillis)}</dd>
              <dt className="text-on-surface-variant">Reference</dt>
              <dd className="font-mono text-xs">{parsed.reference || "-"}</dd>
              <dt className="text-on-surface-variant">Account</dt>
              <dd className="font-mono text-xs">
                {parsed.accountLast4 ? `•••• ${parsed.accountLast4}` : "-"}
              </dd>
            </dl>
            <button
              type="button"
              disabled={busy || ledger.source === "none"}
              onClick={() => void handleSave()}
              className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
            >
              <Icon name="add" size={17} />
              {busy ? "Adding…" : "Add as transaction"}
            </button>
            {ledger.source === "none" ? (
              <p className="text-xs text-on-surface-variant">Sign in to add this transaction.</p>
            ) : null}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
