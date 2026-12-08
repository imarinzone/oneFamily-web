import { useState } from "react";
import { Link } from "react-router-dom";
import { familyMemberAccentColor } from "@/domain/family";
import type { Household } from "@/domain/models";
import { FAMILY_CURRENCY_OPTIONS } from "@/domain/money";
import { useHouseholdActions, useLedger } from "@/state/ledger";
import { useCloudDataStore } from "@/state/cloudData";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { FamilyInviteQrDialog, FamilyQrScannerDialog } from "@/ui/family/FamilyQrDialogs";
import { cn } from "@/ui/cn";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-2.5 text-sm focus:border-primary focus:outline-none";

function useHouseholdRunner() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const run = async (action: () => Promise<void>, successMessage?: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await action();
      if (successMessage) setInfo(successMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, info, run, setInfo };
}

function NoHouseholdCard() {
  const actions = useHouseholdActions();
  const { busy, error, run } = useHouseholdRunner();
  const [name, setName] = useState("Our Family");
  const [budget, setBudget] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [showScanner, setShowScanner] = useState(false);

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-display text-base font-bold">Create a household</h2>
          <p className="text-sm text-on-surface-variant">
            Share a ledger with your family across devices.
          </p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Household name
          </span>
          <input
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Monthly budget
          </span>
          <input
            className={inputClass}
            inputMode="decimal"
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
            placeholder="e.g. 45000"
          />
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(() =>
              actions.create({
                name,
                monthlyBudgetLimit: Number.parseFloat(budget) || 0,
                currencySymbol: "₹",
              }),
            )
          }
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create household"}
        </button>
      </Card>

      <Card className="space-y-3 p-5">
        <div>
          <h2 className="font-display text-base font-bold">Join with a code</h2>
          <p className="text-sm text-on-surface-variant">
            Ask a family member for their household join code, or scan their QR.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            className={`${inputClass} font-mono tracking-widest uppercase`}
            value={joinCode}
            onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
            placeholder="ABC123"
            maxLength={12}
            aria-label="Household join code"
          />
          <button
            type="button"
            disabled={busy || joinCode.trim().length < 4}
            onClick={() => void run(() => actions.join(joinCode))}
            className="shrink-0 rounded-2xl bg-primary-container px-4 text-sm font-bold text-on-primary-container disabled:opacity-50"
          >
            Join
          </button>
        </div>
        <button
          type="button"
          onClick={() => setShowScanner(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-outline-variant/60 px-4 py-2.5 text-sm font-bold text-on-surface-variant hover:bg-surface-high"
        >
          <Icon name="qr_code_scanner" size={18} />
          Scan Family QR
        </button>
      </Card>

      {showScanner ? (
        <FamilyQrScannerDialog
          onClose={() => setShowScanner(false)}
          onCode={(code) => setJoinCode(code)}
        />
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
  );
}

interface HouseholdCardProps {
  household: Household;
  currencySymbol: string;
  source: "local" | "cloud";
  userId: string;
}

function HouseholdCard({ household, currencySymbol, source, userId }: HouseholdCardProps) {
  const actions = useHouseholdActions();
  const { busy, error, info, run, setInfo } = useHouseholdRunner();
  const [name, setName] = useState(household.name);
  const [budget, setBudget] = useState(String(household.monthlyBudgetLimit || ""));
  const [currency, setCurrency] = useState(household.currencySymbol || "₹");
  const [inviteEmail, setInviteEmail] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showInviteQr, setShowInviteQr] = useState(false);

  const members = household.memberUids.map((uid) => ({
    uid,
    name: household.memberNames[uid] ?? "Family Member",
    email: household.memberEmails[uid] ?? "",
    isOwner: household.ownerUid === uid,
    isCurrentUser: uid === userId,
  }));
  const otherMemberKeys = members
    .filter((member) => !member.isCurrentUser)
    .map((member) => member.name);

  async function copyJoinCode() {
    try {
      await navigator.clipboard.writeText(household.joinCode);
      setInfo("Join code copied.");
    } catch {
      setInfo(`Join code: ${household.joinCode}`);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold">{household.name}</h2>
            <p className="text-sm text-on-surface-variant">
              {members.length} {members.length === 1 ? "member" : "members"} · Household budget{" "}
              {household.monthlyBudgetLimit > 0
                ? `${currencySymbol}${household.monthlyBudgetLimit.toLocaleString("en-IN")}`
                : "not set"}
            </p>
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="family_restroom" size={22} />
          </span>
        </div>

        {household.joinCode ? (
          <div className="flex items-center gap-2 rounded-2xl bg-surface-container px-4 py-2.5">
            <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Join code
            </span>
            <span className="flex-1 font-mono text-base font-bold tracking-[0.25em]">
              {household.joinCode}
            </span>
            <button
              type="button"
              onClick={() => void copyJoinCode()}
              aria-label="Copy join code"
              className="flex size-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
            >
              <Icon name="content_copy" size={17} />
            </button>
            <button
              type="button"
              onClick={() => setShowInviteQr(true)}
              aria-label="Show family QR"
              className="flex size-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
            >
              <Icon name="qr_code_2" size={17} />
            </button>
          </div>
        ) : null}

        {showInviteQr ? (
          <FamilyInviteQrDialog household={household} onClose={() => setShowInviteQr(false)} />
        ) : null}

        <ul className="divide-y divide-outline-variant/30">
          {members.map((member) => (
            <li key={member.uid} className="flex items-center gap-3 py-2.5">
              <span
                className="flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{
                  backgroundColor: familyMemberAccentColor(
                    member.name,
                    member.isCurrentUser,
                    otherMemberKeys,
                  ),
                }}
              >
                {member.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  <span className="truncate">{member.name}</span>
                  {member.isOwner ? (
                    <span className="rounded-full bg-secondary-container px-1.5 py-0.5 text-[9px] font-bold text-on-secondary-container uppercase">
                      Owner
                    </span>
                  ) : null}
                  {member.isCurrentUser ? (
                    <span className="rounded-full bg-primary-container px-1.5 py-0.5 text-[9px] font-bold text-on-primary-container uppercase">
                      You
                    </span>
                  ) : null}
                </span>
                {member.email ? (
                  <span className="block truncate text-xs text-on-surface-variant">
                    {member.email}
                  </span>
                ) : null}
              </span>
              {!member.isCurrentUser &&
              !member.isOwner &&
              (source === "local" || household.ownerUid === userId) ? (
                <button
                  type="button"
                  aria-label={`Remove ${member.name}`}
                  disabled={busy}
                  onClick={() => void run(() => actions.removeMember(member.uid))}
                  className="flex size-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container disabled:opacity-40"
                >
                  <Icon name="person_remove" size={18} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>

        {household.invitedEmails.length > 0 ? (
          <div className="text-xs text-on-surface-variant">
            Invited: {household.invitedEmails.join(", ")}
          </div>
        ) : null}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-display text-base font-bold">Invite a family member</h2>
        <div className="flex gap-2">
          <input
            className={inputClass}
            type="email"
            value={inviteEmail}
            onChange={(event) => setInviteEmail(event.target.value)}
            placeholder="family@example.com"
            aria-label="Invite email"
          />
          <button
            type="button"
            disabled={busy || !inviteEmail.includes("@")}
            onClick={() =>
              void run(async () => {
                await actions.invite(inviteEmail);
                setInviteEmail("");
              })
            }
            className="shrink-0 rounded-2xl bg-primary px-4 text-sm font-bold text-on-primary disabled:opacity-50"
          >
            Invite
          </button>
        </div>
        <p className="text-xs text-on-surface-variant">
          {source === "cloud"
            ? "They can join from the household page after signing in with that email."
            : "Local mode adds them to your household on this device. Sign in with Google for real sharing."}
        </p>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="font-display text-base font-bold">Household settings</h2>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Name
          </span>
          <input
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Monthly budget
            </span>
            <input
              className={inputClass}
              inputMode="decimal"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
              Currency
            </span>
            <select
              className={inputClass}
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              {FAMILY_CURRENCY_OPTIONS.map((option) => (
                <option key={option.code} value={option.symbol}>
                  {option.displayName}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(
              () =>
                actions.updateSettings({
                  name,
                  monthlyBudgetLimit: Number.parseFloat(budget) || 0,
                  currencySymbol: currency,
                }),
              "Household updated.",
            )
          }
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
        >
          Save household
        </button>
      </Card>

      <Card className="space-y-3 border-error/30 p-5">
        <h2 className="font-display text-base font-bold text-on-error-container">Danger zone</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!confirmLeave) {
                setConfirmLeave(true);
                return;
              }
              void run(() => actions.leave(), "You left the household.");
            }}
            className="rounded-full bg-error-container px-4 py-2 text-sm font-bold text-on-error-container disabled:opacity-50"
          >
            {confirmLeave ? "Confirm leave" : "Leave household"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              void run(() => actions.deleteHousehold(), "Household deleted.");
            }}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-bold disabled:opacity-50",
              confirmDelete
                ? "bg-error text-on-error"
                : "bg-surface-high text-on-surface-variant",
            )}
          >
            {confirmDelete ? "Confirm delete household" : "Delete household"}
          </button>
        </div>
        <p className="text-xs text-on-surface-variant">
          Leaving removes you from the member list. Deleting removes the household for everyone
          and keeps the transactions.
        </p>
      </Card>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
        >
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="rounded-2xl bg-success/15 px-4 py-2.5 text-sm font-medium text-success">
          {info}
        </p>
      ) : null}
    </div>
  );
}

function PendingInvitesCard({ userId }: { userId: string }) {
  const invites = useCloudDataStore((state) => state.pendingInvites);
  const actions = useHouseholdActions();
  const { busy, error, run } = useHouseholdRunner();
  const pending = invites.filter((invite) => !invite.memberUids.includes(userId));
  if (pending.length === 0) return null;

  return (
    <Card className="space-y-3 border-tertiary/40 bg-tertiary-container/30 p-5">
      <div className="flex items-center gap-2">
        <Icon name="mark_email_unread" size={20} className="text-on-tertiary-container" />
        <h2 className="font-display text-base font-bold text-on-tertiary-container">
          Household invitations
        </h2>
      </div>
      <ul className="space-y-2">
        {pending.map((invite) => (
          <li
            key={invite.id}
            className="flex items-center gap-3 rounded-2xl bg-surface-low px-3 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{invite.name}</p>
              <p className="truncate text-[11px] text-on-surface-variant">
                {invite.memberUids.length}{" "}
                {invite.memberUids.length === 1 ? "member" : "members"} · code {invite.joinCode}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => actions.join(invite.joinCode), "Joined household.")}
              className="shrink-0 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-on-primary disabled:opacity-50"
            >
              Join
            </button>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="text-xs font-medium text-error">
          {error}
        </p>
      ) : null}
    </Card>
  );
}

export function FamilySettings() {
  const ledger = useLedger();

  if (ledger.source === "none") {
    return (
      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="family_restroom" size={24} />
          </span>
          <div>
            <h2 className="font-display text-base font-bold">Sign in to manage your household</h2>
            <p className="text-sm text-on-surface-variant">
              Household sharing syncs through your Firebase account.
            </p>
          </div>
        </div>
        <Link
          to="/auth"
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
        >
          <Icon name="login" size={18} />
          Sign in
        </Link>
      </Card>
    );
  }

  if (!ledger.household) {
    return (
      <div className="space-y-4">
        {ledger.source === "cloud" ? <PendingInvitesCard userId={ledger.userId ?? ""} /> : null}
        <NoHouseholdCard />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {ledger.source === "cloud" ? <PendingInvitesCard userId={ledger.userId ?? ""} /> : null}
      <HouseholdCard
        key={ledger.household.id}
        household={ledger.household}
        currencySymbol={ledger.currencySymbol}
        source={ledger.source === "cloud" ? "cloud" : "local"}
        userId={ledger.userId ?? ""}
      />
    </div>
  );
}
