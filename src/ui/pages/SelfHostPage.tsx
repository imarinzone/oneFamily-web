import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  clearFirebaseConfig,
  parseFirebaseConfigJson,
  resolveFirebaseConfig,
  saveFirebaseConfig,
} from "@/data/firebase/config";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none";

export function SelfHostPage() {
  const existing = useMemo(() => resolveFirebaseConfig(), []);
  const [json, setJson] = useState("");
  const [databaseId, setDatabaseId] = useState(existing?.databaseId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  function handleSave() {
    setError(null);
    setWarnings([]);
    const parsed = parseFirebaseConfigJson(json);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    saveFirebaseConfig({ ...parsed.value.config, databaseId: databaseId.trim() });
    window.location.reload();
  }

  function handleReset() {
    clearFirebaseConfig();
    window.location.reload();
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-2xl bg-surface px-4 py-10 text-on-surface">
      <Link
        to="/auth"
        className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-on-surface-variant hover:text-on-surface"
      >
        <Icon name="arrow_back" size={18} />
        Back to sign in
      </Link>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Self-host Firebase</h1>
      <p className="mt-2 mb-6 text-sm text-on-surface-variant">
        Point this web app at the same Firebase project your Android app uses, or at your own
        private project.
      </p>

      {existing ? (
        <Card className="mb-4 space-y-2 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-success">
            <Icon name="check_circle" size={20} />
            Firebase is configured in this browser
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-on-surface-variant">Project</dt>
            <dd className="font-mono">{existing.projectId}</dd>
            <dt className="text-on-surface-variant">Database</dt>
            <dd className="font-mono">{existing.databaseId || "(default)"}</dd>
            <dt className="text-on-surface-variant">API key</dt>
            <dd className="truncate font-mono">
              {existing.apiKey.slice(0, 6)}…{existing.apiKey.slice(-4)}
            </dd>
          </dl>
          <button
            type="button"
            onClick={handleReset}
            className="mt-1 inline-flex items-center gap-2 rounded-full bg-error-container px-4 py-2 text-sm font-bold text-on-error-container"
          >
            <Icon name="restart_alt" size={18} />
            Reset to build defaults
          </button>
        </Card>
      ) : null}

      <Card className="space-y-4 p-5">
        <div>
          <h2 className="font-display text-lg font-bold">Web app config</h2>
          <p className="text-sm text-on-surface-variant">
            In the Firebase Console open <strong>Project settings → Your apps → Web</strong> and
            copy the <code>firebaseConfig</code> object.
          </p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            firebaseConfig JSON
          </span>
          <textarea
            className={`${inputClass} min-h-40 font-mono text-xs`}
            value={json}
            onChange={(event) => setJson(event.target.value)}
            placeholder={`{\n  "apiKey": "AIza…",\n  "authDomain": "your-project.firebaseapp.com",\n  "projectId": "your-project",\n  "storageBucket": "your-project.firebasestorage.app",\n  "messagingSenderId": "1234567890",\n  "appId": "1:1234567890:web:abc123"\n}`}
            spellCheck={false}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
            Firestore database ID <span className="font-normal normal-case">(optional)</span>
          </span>
          <input
            className={inputClass}
            value={databaseId}
            onChange={(event) => setDatabaseId(event.target.value)}
            placeholder="e.g. onefamily-prod (leave empty for the default database)"
          />
          <span className="block text-xs text-on-surface-variant">
            Use the same named database as the Android app&apos;s{" "}
            <code>FIRESTORE_DATABASE_ID</code> so both apps share data.
          </span>
        </label>

        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
          >
            {error}
          </p>
        ) : null}
        {warnings.length > 0 ? (
          <ul className="list-inside list-disc rounded-2xl bg-secondary-container px-4 py-2.5 text-sm text-on-secondary-container">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : null}

        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary"
        >
          <Icon name="save" size={18} />
          Save configuration
        </button>
      </Card>

      <Card className="mt-4 space-y-2 p-5 text-sm text-on-surface-variant">
        <h2 className="font-display font-bold text-on-surface">Checklist</h2>
        <p className="flex gap-2">
          <Icon name="arrow_right" size={18} />
          Enable <strong>Google</strong> sign-in in Firebase Authentication.
        </p>
        <p className="flex gap-2">
          <Icon name="arrow_right" size={18} />
          Add this site&apos;s domain (and <code>localhost</code>) to Authentication → Settings →
          Authorized domains.
        </p>
        <p className="flex gap-2">
          <Icon name="arrow_right" size={18} />
          Deploy the repository&apos;s <code>firestore.rules</code> to the same database.
        </p>
      </Card>
    </div>
  );
}
