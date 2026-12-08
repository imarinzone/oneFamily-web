import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSessionStore } from "@/state/session";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { SegmentedControl } from "@/ui/components/SegmentedControl";

type AuthMode = "signin" | "signup";

const AUTH_MODE_OPTIONS = [
  { value: "signin", label: "Sign in" },
  { value: "signup", label: "Create account" },
] as const;

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none";

export function AuthPage() {
  const navigate = useNavigate();
  const signIn = useSessionStore((state) => state.signIn);
  const signUp = useSessionStore((state) => state.signUp);
  const enterDemo = useSessionStore((state) => state.enterDemo);
  const signInWithGoogle = useSessionStore((state) => state.signInWithGoogle);
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const authError = useSessionStore((state) => state.authError);

  const [mode, setMode] = useState<AuthMode>("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [firebaseReady, setFirebaseReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void import("@/data/firebase/config").then((module) => {
      if (!cancelled) setFirebaseReady(module.isFirebaseConfigured());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (cloudUser) void navigate("/");
  }, [cloudUser, navigate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result =
        mode === "signin"
          ? await signIn(username, password)
          : await signUp({ username, password, email, displayName });
      if (!result.ok) {
        setError(result.error ?? "Something went wrong. Please try again.");
        return;
      }
      void navigate("/");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDemo() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await enterDemo();
      void navigate("/");
    } catch {
      setError("Could not open the demo. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    if (busy || !firebaseReady) return;
    setBusy(true);
    setError(null);
    const result = await signInWithGoogle();
    setBusy(false);
    if (!result.ok) setError(result.error ?? "Google sign-in failed.");
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-surface px-4 py-10 text-on-surface">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-sm">
            <Icon name="receipt_long" size={30} filled />
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">One Family</h1>
          <p className="text-sm text-on-surface-variant">
            Household and personal finance, private to your family.
          </p>
        </div>

        <Card className="space-y-5 p-6">
          <button
            type="button"
            onClick={() => {
              void handleGoogle();
            }}
            disabled={!firebaseReady || busy}
            className="flex w-full items-center justify-center gap-2.5 rounded-full border border-outline-variant/70 bg-surface-lowest px-4 py-3 text-sm font-bold text-on-surface transition-transform hover:scale-[1.01] disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
              <path
                fill="#4285F4"
                d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.4 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.2v3.1A12 12 0 0 0 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.2a12 12 0 0 0 0 10.8l4.1-3.1z"
              />
              <path
                fill="#EA4335"
                d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.2 6.6l4.1 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
              />
            </svg>
            Continue with Google
          </button>
          {!firebaseReady ? (
            <p className="-mt-2 text-center text-xs text-on-surface-variant">
              Firebase is not configured yet.{" "}
              <Link to="/self-host" className="font-semibold text-primary hover:underline">
                Set it up
              </Link>{" "}
              or use a local account below.
            </p>
          ) : null}
          {authError ? (
            <p
              role="alert"
              className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
            >
              {authError}
            </p>
          ) : null}

          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-outline-variant/60" />
            <span className="text-[11px] font-bold tracking-[0.14em] text-on-surface-variant uppercase">
              or use this device
            </span>
            <span className="h-px flex-1 bg-outline-variant/60" />
          </div>

          <SegmentedControl
            ariaLabel="Authentication mode"
            options={AUTH_MODE_OPTIONS}
            value={mode}
            onChange={(next) => {
              setMode(next);
              setError(null);
            }}
          />

          <form
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
            className="space-y-3"
          >
            {mode === "signup" ? (
              <>
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                    Display name
                  </span>
                  <input
                    className={inputClass}
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    placeholder="e.g. Ritesh Sharma"
                    autoComplete="name"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                    Email <span className="font-normal normal-case">(optional)</span>
                  </span>
                  <input
                    className={inputClass}
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </label>
              </>
            ) : null}

            <label className="block space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Username
              </span>
              <input
                className={inputClass}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="your username"
                autoComplete="username"
                required
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold tracking-wide text-on-surface-variant uppercase">
                Password
              </span>
              <span className="relative block">
                <input
                  className={`${inputClass} pr-12`}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "signup" ? "At least 8 characters" : "your password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-high"
                >
                  <Icon name={showPassword ? "visibility_off" : "visibility"} size={20} />
                </button>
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

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-bold text-on-primary transition-transform hover:scale-[1.01] disabled:opacity-50"
            >
              <Icon name={mode === "signin" ? "login" : "person_add"} size={20} />
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              void handleDemo();
            }}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary-container px-4 py-3 text-sm font-bold text-on-primary-container transition-transform hover:scale-[1.01] disabled:opacity-50"
          >
            <Icon name="celebration" size={20} />
            Try the demo
          </button>
        </Card>

        <div className="mt-6 flex items-center justify-center gap-4 text-sm">
          <Link to="/" className="font-semibold text-primary hover:underline">
            Continue without signing in
          </Link>
          <span className="text-outline">·</span>
          <Link
            to="/self-host"
            className="font-semibold text-on-surface-variant hover:text-on-surface hover:underline"
          >
            Self-host Firebase
          </Link>
        </div>
      </div>
    </main>
  );
}
