import {
  MAX_RECENT_BALANCE_SMS,
  parseBalanceSmsEntry,
  type AccountBalanceSmsRecord,
} from "@/domain/balanceSms";
import type { FinancialAccount } from "@/domain/models";
import { Icon } from "@/ui/components/Icon";
import { formatSmsDateTime } from "@/ui/format";

/** Latest balance SMS linked to an account plus the previous kept entries. */
export function BalanceSmsCard({ account }: { account: FinancialAccount }) {
  const recent = (account.recentBalanceSmsEntries ?? [])
    .map(parseBalanceSmsEntry)
    .filter((row): row is AccountBalanceSmsRecord => row !== null);
  const latest: AccountBalanceSmsRecord | null =
    recent[0] ??
    ((account.lastBalanceSmsBody ?? "").trim()
      ? {
          receivedAtMillis: account.lastBalanceSmsReceivedAtMillis ?? 0,
          signature: "",
          sender: account.lastBalanceSmsSender || "Bank SMS",
          body: account.lastBalanceSmsBody,
          isBalanceOnlyAlert: false,
        }
      : null);
  if (!latest) return null;
  const older = recent.slice(1);

  return (
    <section
      aria-label="Linked balance SMS"
      className="space-y-2 rounded-3xl border border-outline-variant/40 bg-surface-low p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-bold">
          <Icon name="sms" size={16} className="text-tertiary" />
          Linked balance SMS
        </h2>
        <span className="rounded-full bg-surface-high px-2 py-0.5 text-[10px] font-bold text-on-surface-variant">
          {recent.length}/{MAX_RECENT_BALANCE_SMS} kept
        </span>
      </div>
      <p className="text-[11px] font-semibold text-on-surface-variant">
        {latest.sender}
        {latest.receivedAtMillis ? ` · ${formatSmsDateTime(latest.receivedAtMillis)}` : ""}
      </p>
      <p className="text-sm whitespace-pre-line">{latest.body}</p>

      {older.length > 0 ? (
        <details className="border-t border-dashed border-outline-variant/50 pt-2">
          <summary className="cursor-pointer text-[11px] font-bold text-on-surface-variant">
            Previous linked balance SMS (older auto-deleted)
          </summary>
          <ul className="mt-2 space-y-2">
            {older.map((entry, index) => (
              <li key={`${entry.signature}-${index}`} className="rounded-xl bg-surface-container p-2.5">
                <p className="text-[10px] font-semibold text-on-surface-variant">
                  {entry.sender}
                  {entry.receivedAtMillis ? ` · ${formatSmsDateTime(entry.receivedAtMillis)}` : ""}
                </p>
                <p className="text-xs whitespace-pre-line">{entry.body}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

/** One-line latest balance SMS for account list cards (non-interactive). */
export function LatestBalanceSmsLine({ account }: { account: FinancialAccount }) {
  const recent = (account.recentBalanceSmsEntries ?? [])
    .map(parseBalanceSmsEntry)
    .filter((row): row is AccountBalanceSmsRecord => row !== null);
  const latest = recent[0] ?? null;
  const body = latest?.body ?? (account.lastBalanceSmsBody ?? "").trim();
  if (!body) return null;
  return (
    <span className="mt-2 flex items-center gap-1.5 rounded-xl bg-surface-container px-2.5 py-1.5 text-[10px] text-on-surface-variant">
      <Icon name="sms" size={13} className="shrink-0 text-tertiary" />
      <span className="truncate">{body}</span>
      <span className="shrink-0 font-mono font-bold">{recent.length}/3</span>
    </span>
  );
}
