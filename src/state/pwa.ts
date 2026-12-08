import { create } from "zustand";
import { registerSW } from "virtual:pwa-register";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaUiState {
  needRefresh: boolean;
  offlineReady: boolean;
  canInstall: boolean;
  isOnline: boolean;
  dismissUpdate: () => void;
  dismissOfflineReady: () => void;
  update: () => Promise<void>;
  install: () => Promise<"accepted" | "dismissed" | "unavailable">;
}

let updateServiceWorker: ((reloadPage?: boolean) => Promise<void>) | null = null;
let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;

export const usePwaUiStore = create<PwaUiState>()((set) => ({
  needRefresh: false,
  offlineReady: false,
  canInstall: false,
  isOnline: typeof navigator === "undefined" ? true : navigator.onLine,

  dismissUpdate: () => set({ needRefresh: false }),
  dismissOfflineReady: () => set({ offlineReady: false }),

  update: async () => {
    if (!updateServiceWorker) return;
    set({ needRefresh: false });
    await updateServiceWorker(true);
  },

  install: async () => {
    if (!deferredInstallPrompt) return "unavailable";
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    set({ canInstall: false });
    return choice.outcome;
  },
}));

/** Registers the service worker and install/offline listeners. Call once at startup. */
export function setupPwa(): void {
  updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh: () => usePwaUiStore.setState({ needRefresh: true }),
    onOfflineReady: () => usePwaUiStore.setState({ offlineReady: true }),
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    usePwaUiStore.setState({ canInstall: true });
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    usePwaUiStore.setState({ canInstall: false });
  });

  const syncOnlineState = () => usePwaUiStore.setState({ isOnline: navigator.onLine });
  window.addEventListener("online", syncOnlineState);
  window.addEventListener("offline", syncOnlineState);
}
