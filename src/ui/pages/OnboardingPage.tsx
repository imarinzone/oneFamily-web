import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCloudDataStore } from "@/state/cloudData";
import { useHouseholdActions, useLedger } from "@/state/ledger";
import { usePreferencesStore } from "@/state/preferences";
import { Icon } from "@/ui/components/Icon";
import { FamilyInviteQrDialog, FamilyQrScannerDialog } from "@/ui/family/FamilyQrDialogs";
import { cn } from "@/ui/cn";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none";

const MODES = [
  { value: "join", label: "Join family" },
  { value: "create", label: "Create family" },
] as const;

type FamilyMode = (typeof MODES)[number]["value"];

/**
 * First-run setup, mirroring the family section of Android's onboarding:
 * join with a code / QR, create a family, view invites, or continue personally.
 */
export function OnboardingPage() {
  const navigate = useNavigate();
  const ledger = useLedger();
  const actions = useHouseholdActions();
  const setOnboardingDismissed = usePreferencesStore((state) => state.setOnboardingDismissed);
  const pendingInvites = useCloudDataStore((state) => state.pendingInvites);

  const [mode, setMode] = useState<FamilyMode>("join");
  const [joinCode, setJoinCode] = useState("");
  const [familyName, setFamilyName] = useState("Our Family Home");
  const [familyLimit, setFamilyLimit] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [showInviteQr, setShowInviteQr] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const household = ledger.household;
  const invites = pendingInvites.filter(
    (invite) => !ledger.userId || !invite.memberUids.includes(ledger.userId),
  );

  async function run(action: () => Promise<void>, message?: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await action();
      if (message) setInfo(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function finish() {
    setOnboardingDismissed(true);
    void navigate("/");
  }

  const isSoleMember = (household?.memberUids.length ?? 0) <= 1;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-surface px-4 py-8 text-on-surface">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-sm">
          <Icon name="receipt_long" size={30} filled />
        </span>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Welcome to One Family</h1>
        <p className="text-sm text-on-surface-variant">
          Set up your household now, or skip and stay personal.
        </p>
      </div>

      {household ? (
        <div className="space-y-3 rounded-3xl border border-outline-variant/40 bg-surface-low p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
              <Icon name="family_restroom" size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-base font-bold">{household.name}</p>
              <p className="text-xs text-on-surface-variant">
                {household.memberUids.length}{" "}
                {household.memberUids.length === 1 ? "member" : "members"} · code{" "}
                {household.joinCode}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowInviteQr(true)}
              className="flex items-center gap-1.5 rounded-full bg-secondary-container px-4 py-2 text-xs font-bold text-on-secondary-container"
            >
              <Icon name="qr_code_2" size={15} />
              Show family QR
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (!confirmLeave) {
                  setConfirmLeave(true);
                  return;
                }
                void run(async () => {
                  await actions.leave();
                  setConfirmLeave(false);
                }, "You left the family.");
              }}
              className="flex items-center gap-1.5 rounded-full bg-error-container px-4 py-2 text-xs font-bold text-on-error-container disabled:opacity-50"
            >
              <Icon name="logout" size={15} />
              {confirmLeave ? (isSoleMember ? "Confirm leave & delete" : "Confirm leave") : "Leave family"}
            </button>
            {confirmLeave ? (
              <button
                type="button"
                onClick={() => setConfirmLeave(false)}
                className="rounded-full bg-surface-high px-4 py-2 text-xs font-bold text-on-surface-variant"
              >
                Cancel
              </button>
            ) : null}
          </div>
          {isSoleMember ? (
            <p className="text-[11px] text-on-surface-variant">
              You are the only member, so leaving deletes this family group.
            </p>
          ) : null}
        </div>
      ) : (
        <>
          <div className="flex w-full rounded-full border border-outline-variant/50 bg-surface-container p-1">
            {MODES.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={mode === option.value}
                onClick={() => setMode(option.value)}
                className={cn(
                  "flex-1 rounded-full px-3 py-2 text-sm font-semibold transition-colors",
                  mode === option.value
                    ? "bg-primary-container text-on-primary-container shadow-sm"
                    : "text-on-surface-variant hover:bg-surface-high",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {mode === "join" ? (
            <div className="space-y-3 rounded-3xl border border-outline-variant/40 bg-surface-low p-5">
              <h2 className="font-display text-base font-bold">Join with a code</h2>
              <p className="text-sm text-on-surface-variant">
                Enter the invite code a family member shared, or scan their QR.
              </p>
              <div className="flex gap-2">
                <input
                  className={`${inputClass} font-mono tracking-widest uppercase`}
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  placeholder="ABC123"
                  maxLength={12}
                  aria-label="Family join code"
                />
                <button
                  type="button"
                  disabled={busy || joinCode.trim().length < 4}
                  onClick={() => void run(() => actions.join(joinCode), "Joined the family.")}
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
                Scan family QR
              </button>
            </div>
          ) : (
            <div className="space-y-3 rounded-3xl border border-outline-variant/40 bg-surface-low p-5">
              <h2 className="font-display text-base font-bold">Create a family</h2>
              <p className="text-sm text-on-surface-variant">
                Start a shared household and invite your family with a code or QR.
              </p>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Family name
                </span>
                <input
                  className={inputClass}
                  value={familyName}
                  onChange={(event) => setFamilyName(event.target.value)}
                  maxLength={100}
                  aria-label="Family name"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                  Monthly budget
                </span>
                <input
                  className={inputClass}
                  inputMode="decimal"
                  value={familyLimit}
                  onChange={(event) => setFamilyLimit(event.target.value)}
                  placeholder="e.g. 45000"
                  aria-label="Family monthly budget"
                />
              </label>
              <button
                type="button"
                disabled={busy || !familyName.trim()}
                onClick={() =>
                  void run(
                    () =>
                      actions.create({
                        name: familyName,
                        monthlyBudgetLimit: Number.parseFloat(familyLimit) || 0,
                        currencySymbol: ledger.currencySymbol,
                      }),
                    "Family created.",
                  )
                }
                className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
              >
                {busy ? "Creating…" : "Create family"}
              </button>
            </div>
          )}

          {invites.length > 0 ? (
            <div className="space-y-2 rounded-3xl border border-tertiary/40 bg-tertiary-container/30 p-5">
              <h2 className="font-display text-base font-bold text-on-tertiary-container">
                Invitations
              </h2>
              <ul className="space-y-2">
                {invites.map((invite) => (
                  <li
                    key={invite.id}
                    className="flex items-center gap-3 rounded-2xl bg-surface-low px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{invite.name}</p>
                      <p className="truncate text-[11px] text-on-surface-variant">
                        code {invite.joinCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void run(() => actions.join(invite.joinCode), "Joined the family.")}
                      className="shrink-0 rounded-full bg-primary px-4 py-1.5 text-xs font-bold text-on-primary disabled:opacity-50"
                    >
                      Join
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}

      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
        >
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="rounded-2xl bg-primary-container px-4 py-2.5 text-sm font-medium text-on-primary-container">
          {info}
        </p>
      ) : null}

      <div className="mt-auto space-y-2 pt-4">
        <button
          type="button"
          onClick={finish}
          className="w-full rounded-full bg-primary px-5 py-3 text-sm font-bold text-on-primary"
        >
          {household ? "Continue to app" : "Continue without a family"}
        </button>
        {!household ? (
          <p className="text-center text-[11px] text-on-surface-variant">
            You can join or create a family later in Settings → Family &amp; Household.
          </p>
        ) : null}
      </div>

      {showScanner ? (
        <FamilyQrScannerDialog onClose={() => setShowScanner(false)} onCode={setJoinCode} />
      ) : null}
      {showInviteQr && household ? (
        <FamilyInviteQrDialog household={household} onClose={() => setShowInviteQr(false)} />
      ) : null}
    </div>
  );
}
