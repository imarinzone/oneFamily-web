import type { User } from "firebase/auth";
import { getFirebaseServices } from "@/data/firebase/config";

export interface CloudUser {
  uid: string;
  displayName: string;
  email: string;
  photoUrl: string;
}

export function toCloudUser(user: User): CloudUser {
  return {
    uid: user.uid,
    displayName: user.displayName?.trim() || "Family Member",
    email: user.email?.trim() ?? "",
    photoUrl: user.photoURL ?? "",
  };
}

export async function signInWithGoogle(): Promise<void> {
  const { auth } = await getFirebaseServices();
  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = await import(
    "firebase/auth"
  );
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
}

export async function signOutCloud(): Promise<void> {
  const { auth } = await getFirebaseServices();
  const { signOut } = await import("firebase/auth");
  await signOut(auth);
}

/** Subscribes to Firebase auth state. Returns an unsubscribe function. */
export async function subscribeToAuthState(
  callback: (user: User | null) => void,
): Promise<() => void> {
  const { auth } = await getFirebaseServices();
  const { getRedirectResult, onAuthStateChanged } = await import("firebase/auth");
  // Completes a redirect-based sign-in, if the popup had been blocked.
  getRedirectResult(auth).catch(() => undefined);
  return onAuthStateChanged(auth, callback);
}

export function describeAuthError(error: unknown): string {
  const code = (error as { code?: string }).code ?? "";
  switch (code) {
    case "auth/unauthorized-domain":
      return "This site's domain is not authorized for Google sign-in. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.";
    case "auth/operation-not-allowed":
      return "Google sign-in is not enabled for this Firebase project. Enable it in Firebase Console -> Authentication -> Sign-in method.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Sign-in was cancelled.";
    case "auth/network-request-failed":
      return "Network error while signing in. Check your connection and try again.";
    case "auth/invalid-api-key":
      return "The Firebase API key is invalid. Re-check your web app configuration.";
    default: {
      const message = error instanceof Error ? error.message : "";
      return message || "Could not sign in with Google. Please try again.";
    }
  }
}
