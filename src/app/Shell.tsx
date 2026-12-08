import { useEffect, useState } from "react";
import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { NAV_ITEMS } from "@/app/navigation";
import { useSessionStore, userInitials } from "@/state/session";
import { useCloudDataStore } from "@/state/cloudData";
import { useLedger } from "@/state/ledger";
import { usePreferencesStore } from "@/state/preferences";
import { useTransactionDialogStore } from "@/state/transactionDialog";
import { useToggleTheme } from "@/state/theme";
import { Icon } from "@/ui/components/Icon";
import { cn } from "@/ui/cn";
import { TransactionDialogHost } from "@/ui/transactions/TransactionDialog";
import { QuickCategoryDialogHost } from "@/ui/transactions/QuickCategoryDialog";
import { AccountDialogHost } from "@/ui/accounts/AccountDialog";
import { FinanceWallpaper } from "@/ui/components/FinanceWallpaper";

function BrandMark({ showWordmark = true }: { showWordmark?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-on-primary shadow-sm">
        <Icon name="receipt_long" size={20} filled />
      </span>
      {showWordmark ? (
        <span className="font-display text-lg font-extrabold tracking-tight">One Family</span>
      ) : null}
    </span>
  );
}

function ThemeToggleButton() {
  const toggleTheme = useToggleTheme();
  return (
    <button
      type="button"
      aria-label="Toggle light or dark theme"
      onClick={toggleTheme}
      className="flex size-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-high hover:text-on-surface"
    >
      <Icon name="dark_mode" className="dark:hidden" />
      <Icon name="light_mode" className="hidden dark:block" />
    </button>
  );
}

function AvatarButton() {
  const localUser = useSessionStore((state) => state.localUser);
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const initials = userInitials(localUser ?? cloudUser);
  return (
    <NavLink
      to="/settings/account"
      aria-label={`${initials} - open account settings`}
      className="flex size-10 items-center justify-center rounded-full bg-tertiary-container font-display text-sm font-bold text-on-tertiary-container transition-transform hover:scale-105"
    >
      {initials}
    </NavLink>
  );
}

function SideRail() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-24 flex-col items-center border-r border-outline-variant/40 bg-surface-low/60 py-5 backdrop-blur md:flex">
      <NavLink to="/" aria-label="One Family home" className="mb-8">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-sm">
          <Icon name="receipt_long" size={24} filled />
        </span>
      </NavLink>
      <nav aria-label="Primary" className="flex flex-1 flex-col items-center gap-2">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "group flex w-20 flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-[11px] font-semibold transition-colors",
                isActive
                  ? "bg-primary-container text-on-primary-container"
                  : "text-on-surface-variant hover:bg-surface-high hover:text-on-surface",
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon name={item.icon} size={24} filled={isActive} />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <ThemeToggleButton />
    </aside>
  );
}

function BottomNav() {
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 pb-safe md:hidden">
      <div className="mx-3 mb-3 flex items-center justify-around rounded-[1.9rem] border border-outline-variant/40 bg-surface-low/95 px-2 py-2 shadow-dock backdrop-blur-xl">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "flex min-w-16 flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[10px] font-bold transition-colors",
                isActive
                  ? "bg-primary-container text-on-primary-container"
                  : "text-on-surface-variant hover:text-on-surface",
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon name={item.icon} size={22} filled={isActive} />
                <span>{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function SyncStatusBanner() {
  const status = useCloudDataStore((state) => state.status);
  const error = useCloudDataStore((state) => state.error);

  if (status === "loading") {
    return (
      <div
        role="status"
        className="mb-3 flex items-center gap-2 rounded-2xl bg-secondary-container px-4 py-2.5 text-xs font-bold text-on-secondary-container"
      >
        <span className="inline-flex animate-spin">
          <Icon name="sync" size={16} />
        </span>
        Syncing your family ledger…
      </div>
    );
  }
  if (status === "error" && error) {
    return (
      <div
        role="alert"
        className="mb-3 flex items-start gap-2 rounded-2xl bg-error-container px-4 py-2.5 text-xs font-medium text-on-error-container"
      >
        <Icon name="error" size={16} className="mt-0.5 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }
  return null;
}

function AddTransactionFab() {  const openNew = useTransactionDialogStore((state) => state.openNew);
  return (
    <button
      type="button"
      aria-label="Add transaction"
      onClick={openNew}
      className="fixed right-4 bottom-24 z-40 flex size-14 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-lg transition-transform hover:scale-105 md:right-8 md:bottom-8"
    >
      <Icon name="add" size={28} />
    </button>
  );
}

/** Sends first-run users (signed in, no household, not dismissed) to onboarding. */
function OnboardingGate() {
  const ledger = useLedger();
  const dismissed = usePreferencesStore((state) => state.onboardingDismissed);
  const location = useLocation();
  // Give the local IndexedDB household query a moment to resolve before deciding.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), 1500);
    return () => window.clearTimeout(timer);
  }, []);
  if (!settled || ledger.source === "none" || ledger.loading) return null;
  if (dismissed || ledger.household) return null;
  if (location.pathname.startsWith("/onboarding")) return null;
  return <Navigate to="/onboarding" replace />;
}

export function Shell() {
  return (
    <div className="relative min-h-dvh text-on-surface">
      <OnboardingGate />
      <FinanceWallpaper />
      <SideRail />
      <div className="relative md:pl-24">
        <header className="sticky top-0 z-30 border-b border-outline-variant/20 bg-surface/85 pt-safe backdrop-blur-xl">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
            <NavLink to="/" aria-label="One Family home" className="md:hidden">
              <BrandMark />
            </NavLink>
            <span className="hidden text-sm font-semibold text-on-surface-variant md:block">
              Household finance, together.
            </span>
            <div className="flex items-center gap-1.5">
              <span className="md:hidden">
                <ThemeToggleButton />
              </span>
              <AvatarButton />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-32 md:px-8 md:pb-16">
          <SyncStatusBanner />
          <Outlet />
        </main>
      </div>
      <AddTransactionFab />
      <TransactionDialogHost />
      <QuickCategoryDialogHost />
      <AccountDialogHost />
      <BottomNav />
    </div>
  );
}
