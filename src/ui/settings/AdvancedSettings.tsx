import { useState } from "react";
import { Link } from "react-router-dom";
import { db } from "@/data/db";
import { isFirebaseConfigured } from "@/data/firebase/config";
import { usePreferencesStore } from "@/state/preferences";
import { usePwaUiStore } from "@/state/pwa";
import { useSessionStore } from "@/state/session";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { Switch } from "@/ui/components/Switch";

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function AdvancedSettings() {
  const expertModeEnabled = usePreferencesStore((state) => state.expertModeEnabled);
  const setExpertModeEnabled = usePreferencesStore((state) => state.setExpertModeEnabled);
  const crashReportingEnabled = usePreferencesStore((state) => state.crashReportingEnabled);
  const setCrashReportingEnabled = usePreferencesStore((state) => state.setCrashReportingEnabled);
  const selfTransfersAutoExcluded = usePreferencesStore(
    (state) => state.selfTransfersAutoExcluded,
  );
  const setSelfTransfersAutoExcluded = usePreferencesStore(
    (state) => state.setSelfTransfersAutoExcluded,
  );
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const localUser = useSessionStore((state) => state.localUser);
  const customCategories = usePreferencesStore((state) => state.customCategories);
  const addCustomCategory = usePreferencesStore((state) => state.addCustomCategory);
  const removeCustomCategory = usePreferencesStore((state) => state.removeCustomCategory);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryEmoji, setNewCategoryEmoji] = useState("");
  const canInstall = usePwaUiStore((state) => state.canInstall);
  const install = usePwaUiStore((state) => state.install);
  const [installMessage, setInstallMessage] = useState<string | null>(null);
  const isIos =
    typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

  const [diagnostics] = useState(() => ({
    firebaseConfigured: isFirebaseConfigured(),
    standalone:
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches,
    serviceWorker: typeof navigator !== "undefined" && "serviceWorker" in navigator,
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
  }));
  const [storage, setStorage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  async function checkStorage() {
    if (!navigator.storage?.estimate) {
      setStorage("Storage estimate is not available in this browser.");
      return;
    }
    const estimate = await navigator.storage.estimate();
    setStorage(
      `Using ${formatBytes(estimate.usage ?? 0)} of ${formatBytes(estimate.quota ?? 0)} available.`,
    );
  }

  async function clearLocalData() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setClearing(true);
    try {
      localStorage.clear();
      await db.delete();
      window.location.reload();
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-5">
        <div>
          <h2 className="font-display text-base font-bold">Custom categories</h2>
          <p className="text-sm text-on-surface-variant">
            Extra categories (with an optional emoji) appear in every category picker.
          </p>
        </div>
        {customCategories.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {customCategories.map((category) => (
              <li
                key={category.name}
                className="flex items-center gap-1 rounded-full bg-secondary-container px-2.5 py-1 text-xs font-bold text-on-secondary-container"
              >
                {category.emoji ? `${category.emoji} ` : ""}
                {category.name}
                <button
                  type="button"
                  aria-label={`Remove custom category ${category.name}`}
                  onClick={() => removeCustomCategory(category.name)}
                  className="flex size-4 items-center justify-center rounded-full hover:bg-black/10"
                >
                  <Icon name="close" size={11} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-on-surface-variant">No custom categories yet.</p>
        )}
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!newCategoryName.trim()) return;
            addCustomCategory({ name: newCategoryName, emoji: newCategoryEmoji });
            setNewCategoryName("");
            setNewCategoryEmoji("");
          }}
        >
          <input
            className="w-16 shrink-0 rounded-2xl border border-outline-variant/60 bg-surface-container px-3 py-2 text-center text-sm focus:outline-none"
            value={newCategoryEmoji}
            onChange={(event) => setNewCategoryEmoji(event.target.value)}
            placeholder="🙂"
            maxLength={4}
            aria-label="Category emoji"
          />
          <input
            className="w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-2 text-sm focus:outline-none"
            value={newCategoryName}
            onChange={(event) => setNewCategoryName(event.target.value)}
            placeholder="e.g. Pet Care"
            maxLength={40}
            aria-label="Custom category name"
          />
          <button
            type="submit"
            disabled={!newCategoryName.trim()}
            className="shrink-0 rounded-2xl bg-primary px-4 text-sm font-bold text-on-primary disabled:opacity-50"
          >
            Add
          </button>
        </form>
      </Card>

      <Card className="space-y-3 p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold">Expert mode</h2>
            <p className="text-sm text-on-surface-variant">
              Shows technical diagnostics and raw settings details.
            </p>
          </div>
          <Switch
            label="Expert mode"
            checked={expertModeEnabled}
            onChange={setExpertModeEnabled}
          />
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-outline-variant/40 pt-3">
          <div>
            <h2 className="font-display text-base font-bold">Crash analytics</h2>
            <p className="text-sm text-on-surface-variant">
              Keep anonymous error reports in this browser's console log.
            </p>
          </div>
          <Switch
            label="Crash analytics"
            checked={crashReportingEnabled}
            onChange={setCrashReportingEnabled}
          />
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-outline-variant/40 pt-3">
          <div>
            <h2 className="font-display text-base font-bold">Self-transfers excluded</h2>
            <p className="text-sm text-on-surface-variant">
              Transfers between your own accounts do not count as spending.
            </p>
          </div>
          <Switch
            label="Self transfers excluded"
            checked={selfTransfersAutoExcluded}
            onChange={setSelfTransfersAutoExcluded}
          />
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-display text-base font-bold">Install the app</h2>
        <p className="text-sm text-on-surface-variant">
          Add One Family to your home screen for a fullscreen, offline-capable experience.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canInstall}
            onClick={() => {
              void install().then((outcome) => {
                if (outcome === "accepted") setInstallMessage("Installing One Family…");
                else if (outcome === "dismissed") setInstallMessage("Install was dismissed.");
              });
            }}
            className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
          >
            <Icon name="install_desktop" size={18} />
            Install app
          </button>
          {installMessage ? (
            <span className="text-xs text-on-surface-variant">{installMessage}</span>
          ) : null}
        </div>
        {!canInstall ? (
          <p className="text-xs text-on-surface-variant">
            {isIos
              ? "On iPhone/iPad: open the Share menu and choose “Add to Home Screen”."
              : "If the button is disabled, use your browser menu: “Install app” or “Add to Home Screen”. It may already be installed."}
          </p>
        ) : null}
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-display text-base font-bold">Diagnostics</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-on-surface-variant">Session</dt>
          <dd>{cloudUser ? "Firebase (cloud)" : localUser ? "Local account" : "Signed out"}</dd>
          <dt className="text-on-surface-variant">Firebase configured</dt>
          <dd>{diagnostics.firebaseConfigured ? "Yes" : "No"}</dd>
          <dt className="text-on-surface-variant">Installed PWA</dt>
          <dd>{diagnostics.standalone ? "Yes (standalone)" : "No (browser tab)"}</dd>
          <dt className="text-on-surface-variant">Service worker</dt>
          <dd>{diagnostics.serviceWorker ? "Supported" : "Not supported"}</dd>
          <dt className="text-on-surface-variant">Network</dt>
          <dd>{diagnostics.online ? "Online" : "Offline"}</dd>
          <dt className="text-on-surface-variant">Version</dt>
          <dd className="font-mono">0.1.0</dd>
        </dl>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void checkStorage()}
            className="rounded-full bg-surface-high px-4 py-2 text-sm font-bold text-on-surface-variant hover:text-on-surface"
          >
            Check storage usage
          </button>
          <Link
            to="/self-host"
            className="rounded-full bg-surface-high px-4 py-2 text-sm font-bold text-on-surface-variant hover:text-on-surface"
          >
            Firebase setup
          </Link>
        </div>
        {storage ? <p className="text-xs text-on-surface-variant">{storage}</p> : null}
        {expertModeEnabled ? (
          <pre className="overflow-x-auto rounded-2xl bg-surface-container p-3 font-mono text-[10px] whitespace-pre-wrap text-on-surface-variant">
            {JSON.stringify(diagnostics, null, 2)}
          </pre>
        ) : null}
      </Card>

      <Card className="space-y-3 border-error/30 p-5">
        <h2 className="font-display text-base font-bold text-on-error-container">
          Clear local data
        </h2>
        <p className="text-sm text-on-surface-variant">
          Removes local accounts, offline ledger data, saved themes, and the self-host Firebase
          config from this browser. Firebase cloud data is not deleted.
        </p>
        <button
          type="button"
          disabled={clearing}
          onClick={() => void clearLocalData()}
          className="rounded-full bg-error-container px-4 py-2 text-sm font-bold text-on-error-container disabled:opacity-50"
        >
          <span className="flex items-center gap-1.5">
            <Icon name="delete_forever" size={18} />
            {clearing ? "Clearing…" : confirmClear ? "Confirm clear local data" : "Clear local data"}
          </span>
        </button>
      </Card>
    </div>
  );
}
