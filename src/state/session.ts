import { create } from "zustand";
import type { LocalUserRecord } from "@/data/db";
import type { CloudUser } from "@/data/firebase/auth";
import {
  getActiveLocalUser,
  signInLocal,
  signOutLocal,
  signUpLocal,
  type AuthResult,
  type SignUpInput,
} from "@/data/local/localAuth";
import { enterDemoAccount } from "@/data/local/demoData";

export type SessionKind = "loading" | "signed-out" | "local" | "cloud";

interface SessionState {
  kind: SessionKind;
  localUser: LocalUserRecord | null;
  cloudUser: CloudUser | null;
  authError: string | null;
  initialize: () => Promise<void>;
  signIn: (username: string, password: string) => Promise<AuthResult>;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  enterDemo: () => Promise<void>;
  signInWithGoogle: () => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

let authUnsubscribePromise: Promise<() => void> | null = null;

async function loadLocalSession(): Promise<LocalUserRecord | null> {
  return getActiveLocalUser();
}

export const useSessionStore = create<SessionState>()((set, get) => ({
  kind: "loading",
  localUser: null,
  cloudUser: null,
  authError: null,

  initialize: async () => {
    const local = await loadLocalSession();
    const { isFirebaseConfigured } = await import("@/data/firebase/config");
    if (!isFirebaseConfigured()) {
      set(local ? { kind: "local", localUser: local } : { kind: "signed-out", localUser: null });
      return;
    }
    try {
      const { subscribeToAuthState, toCloudUser } = await import("@/data/firebase/auth");
      authUnsubscribePromise ??= subscribeToAuthState((user) => {
        if (user) {
          set({ kind: "cloud", cloudUser: toCloudUser(user), localUser: null, authError: null });
        } else {
          void loadLocalSession().then((localUser) => {
            set(
              localUser
                ? { kind: "local", localUser, cloudUser: null }
                : { kind: "signed-out", localUser: null, cloudUser: null },
            );
          });
        }
      });
      await authUnsubscribePromise;
    } catch {
      set(local ? { kind: "local", localUser: local } : { kind: "signed-out", localUser: null });
    }
  },

  signIn: async (username, password) => {
    const result = await signInLocal(username, password);
    if (result.ok && result.user) set({ kind: "local", localUser: result.user });
    return result;
  },

  signUp: async (input) => {
    const result = await signUpLocal(input);
    if (result.ok && result.user) set({ kind: "local", localUser: result.user });
    return result;
  },

  enterDemo: async () => {
    const user = await enterDemoAccount();
    set({ kind: "local", localUser: user });
  },

  signInWithGoogle: async () => {
    set({ authError: null });
    try {
      const { signInWithGoogle } = await import("@/data/firebase/auth");
      await signInWithGoogle();
      // The auth listener updates the session once Firebase reports the user.
      return { ok: true };
    } catch (error) {
      const { describeAuthError } = await import("@/data/firebase/auth");
      const message = describeAuthError(error);
      set({ authError: message });
      return { ok: false, error: message };
    }
  },

  signOut: async () => {
    if (get().cloudUser) {
      try {
        const { signOutCloud } = await import("@/data/firebase/auth");
        await signOutCloud();
      } catch {
        // Ignore: local sign-out below must always succeed.
      }
    }
    signOutLocal();
    set({ kind: "signed-out", localUser: null, cloudUser: null, authError: null });
  },
}));

/** Two-letter initials for avatars. */
export function userInitials(
  user: { displayName?: string; username?: string } | null,
): string {
  if (!user) return "OF";
  const name = user.displayName?.trim() ?? "";
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (user.username ?? "OF").slice(0, 2).toUpperCase();
}
