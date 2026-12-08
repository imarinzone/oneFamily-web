import { Link, useNavigate } from "react-router-dom";
import { useCloudDataStore } from "@/state/cloudData";
import { useSessionStore, userInitials } from "@/state/session";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";

interface AccountSettingsProps {
  onSignOut?: () => void;
}

export function AccountSettings({ onSignOut }: AccountSettingsProps) {
  const navigate = useNavigate();
  const kind = useSessionStore((state) => state.kind);
  const localUser = useSessionStore((state) => state.localUser);
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const signOut = useSessionStore((state) => state.signOut);
  const cloudStatus = useCloudDataStore((state) => state.status);
  const cloudError = useCloudDataStore((state) => state.error);
  const household = useCloudDataStore((state) => state.household);

  const signOutAndLeave = () => {
    void signOut().then(() => {
      if (onSignOut) onSignOut();
      else void navigate("/auth");
    });
  };

  if (kind === "cloud" && cloudUser) {
    return (
      <Card className="space-y-5 p-6">
        <div className="flex items-center gap-4">
          {cloudUser.photoUrl ? (
            <img
              src={cloudUser.photoUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="size-14 rounded-full object-cover"
            />
          ) : (
            <span className="flex size-14 items-center justify-center rounded-full bg-tertiary-container font-display text-lg font-bold text-on-tertiary-container">
              {userInitials(cloudUser)}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold">{cloudUser.displayName}</h2>
            {cloudUser.email ? (
              <p className="truncate text-sm text-on-surface-variant">{cloudUser.email}</p>
            ) : null}
            <p className="truncate font-mono text-xs text-on-surface-variant/70">
              uid: {cloudUser.uid}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-2xl bg-surface-container px-4 py-3 text-sm text-on-surface-variant">
          <Icon name="cloud_done" size={20} className="text-success" />
          <div>
            <p className="font-semibold text-on-surface">
              {cloudStatus === "ready"
                ? "Firebase sync is live"
                : cloudStatus === "error"
                  ? "Firebase sync has a problem"
                  : "Connecting to Firebase…"}
            </p>
            <p>{household ? `Household: ${household.name}` : "No household joined yet."}</p>
            {cloudError ? <p className="mt-1 text-danger">{cloudError}</p> : null}
          </div>
        </div>

        <button
          type="button"
          onClick={signOutAndLeave}
          className="inline-flex items-center gap-2 rounded-full bg-error-container px-5 py-2.5 text-sm font-bold text-on-error-container transition-transform hover:scale-[1.02]"
        >
          <Icon name="logout" size={18} />
          Sign out
        </button>
      </Card>
    );
  }

  if (kind === "local" && localUser) {
    return (
      <Card className="space-y-5 p-6">
        <div className="flex items-center gap-4">
          <span className="flex size-14 items-center justify-center rounded-full bg-tertiary-container font-display text-lg font-bold text-on-tertiary-container">
            {userInitials(localUser)}
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold">{localUser.displayName}</h2>
            <p className="truncate text-sm text-on-surface-variant">@{localUser.username}</p>
            {localUser.email ? (
              <p className="truncate text-xs text-on-surface-variant/80">{localUser.email}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-surface-container px-4 py-3 text-sm text-on-surface-variant">
          <Icon name="devices" size={20} />
          Local account - stored on this device only. Sign in with Google to sync with your Android
          app.
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={signOutAndLeave}
            className="inline-flex items-center gap-2 rounded-full bg-error-container px-5 py-2.5 text-sm font-bold text-on-error-container transition-transform hover:scale-[1.02]"
          >
            <Icon name="logout" size={18} />
            Sign out
          </button>
          <Link
            to="/auth"
            className="inline-flex items-center gap-2 rounded-full bg-primary-container px-5 py-2.5 text-sm font-bold text-on-primary-container"
          >
            <Icon name="cloud" size={18} />
            Sign in with Google
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-4 p-6">
      <div className="flex items-center gap-4">
        <span className="flex size-14 items-center justify-center rounded-full bg-surface-high text-on-surface-variant">
          <Icon name="person" size={28} />
        </span>
        <div>
          <h2 className="font-display text-lg font-bold">Not signed in</h2>
          <p className="text-sm text-on-surface-variant">
            Sign in to load your family ledger on this device.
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
