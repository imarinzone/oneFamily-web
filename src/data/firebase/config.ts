import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore";

/** Everything needed to talk to the same Firebase project as the Android app. */
export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  /** Named Firestore database (empty string means the "(default)" database). */
  databaseId: string;
}

export const FIREBASE_CONFIG_STORAGE_KEY = "one-family.firebase.config";

export class FirebaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Firebase is not configured. Add your web app config in Settings -> Self-host Firebase or in web/.env.",
    );
    this.name = "FirebaseNotConfiguredError";
  }
}

function readEnvConfig(): FirebaseWebConfig | null {
  const config: FirebaseWebConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "",
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "",
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? "",
    databaseId: import.meta.env.VITE_FIRESTORE_DATABASE_ID ?? "",
  };
  return isCompleteConfig(config) ? config : null;
}

function isCompleteConfig(config: Partial<FirebaseWebConfig> | null | undefined): boolean {
  if (!config) return false;
  return Boolean(config.apiKey && config.projectId && config.appId);
}

function readStoredConfig(): FirebaseWebConfig | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>;
    if (!isCompleteConfig(parsed)) return null;
    return {
      apiKey: parsed.apiKey ?? "",
      authDomain: parsed.authDomain ?? "",
      projectId: parsed.projectId ?? "",
      storageBucket: parsed.storageBucket ?? "",
      messagingSenderId: parsed.messagingSenderId ?? "",
      appId: parsed.appId ?? "",
      databaseId: parsed.databaseId ?? "",
    };
  } catch {
    return null;
  }
}

/** Self-hosted config (saved in this browser) wins over build-time env config. */
export function resolveFirebaseConfig(): FirebaseWebConfig | null {
  return readStoredConfig() ?? readEnvConfig();
}

export function isFirebaseConfigured(): boolean {
  return resolveFirebaseConfig() !== null;
}

export function saveFirebaseConfig(config: FirebaseWebConfig): void {
  localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function clearFirebaseConfig(): void {
  localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
}

export interface ParsedFirebaseConfigInput {
  config: Omit<FirebaseWebConfig, "databaseId">;
  warnings: string[];
}

/**
 * Accepts the JSON object from Firebase Console -> Project settings -> Web app
 * (either the raw object or the `firebaseConfig` object inside it).
 */
export function parseFirebaseConfigJson(
  raw: string,
): { ok: true; value: ParsedFirebaseConfigInput } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That is not valid JSON. Paste the Firebase web config object." };
  }
  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Expected a JSON object with your Firebase web app config." };
  }
  const candidate = parsed as Record<string, unknown>;
  const nested = candidate.firebaseConfig;
  const source =
    nested && typeof nested === "object" ? (nested as Record<string, unknown>) : candidate;

  const read = (key: string): string =>
    typeof source[key] === "string" ? source[key].trim() : "";

  const config = {
    apiKey: read("apiKey"),
    authDomain: read("authDomain"),
    projectId: read("projectId"),
    storageBucket: read("storageBucket"),
    messagingSenderId: read("messagingSenderId"),
    appId: read("appId"),
  };

  if (!config.apiKey || !config.projectId || !config.appId) {
    return {
      ok: false,
      error: "The config is missing apiKey, projectId, or appId. Paste the full web app config.",
    };
  }
  if (!config.authDomain) {
    return {
      ok: false,
      error: "The config is missing authDomain, which Google sign-in needs. Re-copy it from Firebase.",
    };
  }

  const warnings: string[] = [];
  if (!config.storageBucket) warnings.push("storageBucket is empty; that is fine for this app.");
  if (!config.messagingSenderId) warnings.push("messagingSenderId is empty; push is not enabled.");

  return { ok: true, value: { config, warnings } };
}

// ---------------------------------------------------------------------------
// Lazily initialized Firebase services
// ---------------------------------------------------------------------------

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let servicesPromise: Promise<FirebaseServices> | null = null;

async function initializeServices(): Promise<FirebaseServices> {
  const config = resolveFirebaseConfig();
  if (!config) throw new FirebaseNotConfiguredError();

  const { initializeApp, getApps } = await import("firebase/app");
  const { getAuth } = await import("firebase/auth");
  const {
    getFirestore,
    initializeFirestore,
    persistentLocalCache,
    persistentMultipleTabManager,
  } = await import("firebase/firestore");

  const appConfig = {
    apiKey: config.apiKey,
    authDomain: config.authDomain,
    projectId: config.projectId,
    storageBucket: config.storageBucket,
    messagingSenderId: config.messagingSenderId,
    appId: config.appId,
  };
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(appConfig);
  const auth = getAuth(app);
  const databaseId = config.databaseId || undefined;

  let db: Firestore;
  try {
    const settings = {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    };
    db = databaseId
      ? initializeFirestore(app, settings, databaseId)
      : initializeFirestore(app, settings);
  } catch {
    // Already initialized (e.g. during hot reload) - reuse it.
    db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }

  return { app, auth, db };
}

export async function getFirebaseServices(): Promise<FirebaseServices> {
  if (!servicesPromise) {
    servicesPromise = initializeServices().catch((error: unknown) => {
      servicesPromise = null;
      throw error;
    });
  }
  return servicesPromise;
}

/** Test-only reset of the cached services. */
export function resetFirebaseServicesForTest(): void {
  servicesPromise = null;
}
