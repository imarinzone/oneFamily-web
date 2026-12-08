import { usePwaUiStore } from "@/state/pwa";
import { Icon } from "@/ui/components/Icon";

/** Global PWA status pills: offline, update available, ready offline. */
export function PwaToasts() {
  const needRefresh = usePwaUiStore((state) => state.needRefresh);
  const offlineReady = usePwaUiStore((state) => state.offlineReady);
  const isOnline = usePwaUiStore((state) => state.isOnline);
  const dismissUpdate = usePwaUiStore((state) => state.dismissUpdate);
  const dismissOfflineReady = usePwaUiStore((state) => state.dismissOfflineReady);
  const update = usePwaUiStore((state) => state.update);

  return (
    <>
      {!isOnline ? (
        <div
          role="status"
          className="fixed top-3 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-outline-variant/50 bg-inverse-surface px-4 py-2 text-xs font-bold text-inverse-on-surface shadow-lg"
        >
          <Icon name="wifi_off" size={16} />
          Offline · changes save on this device
        </div>
      ) : null}

      {needRefresh ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-[60] flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-2xl border border-outline-variant/50 bg-surface-lowest px-4 py-3 shadow-2xl md:bottom-6"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="system_update_alt" size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">A new version is ready</p>
            <p className="text-xs text-on-surface-variant">Reload to get the latest changes.</p>
          </div>
          <button
            type="button"
            onClick={() => void update()}
            className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-on-primary"
          >
            Reload
          </button>
          <button
            type="button"
            aria-label="Dismiss update"
            onClick={dismissUpdate}
            className="text-on-surface-variant hover:text-on-surface"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      ) : offlineReady ? (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-outline-variant/50 bg-surface-lowest px-4 py-2 text-xs font-bold shadow-xl md:bottom-6"
        >
          <Icon name="offline_bolt" size={16} className="text-success" />
          App ready to work offline
          <button
            type="button"
            aria-label="Dismiss offline notice"
            onClick={dismissOfflineReady}
            className="text-on-surface-variant hover:text-on-surface"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      ) : null}
    </>
  );
}
