import { useState } from "react";
import {
  WEEKLY_DAY_OPTIONS,
  formatClock12Hour,
  getSummaryTime,
  isNotificationSubCategoryEnabled,
  isSpendSummaryCategory,
  withNotificationSubCategoryEnabled,
  withSummaryTime,
  NOTIFICATION_SUB_CATEGORIES,
  NOTIFICATION_SUB_CATEGORY_ORDER,
  type NotificationSubCategory,
} from "@/domain/settings";
import { usePreferencesStore } from "@/state/preferences";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { Switch } from "@/ui/components/Switch";

const SUB_CATEGORY_ICONS: Record<NotificationSubCategory, string> = {
  EXPENSES: "south_west",
  INCOME: "north_east",
  FAMILY_SYNC: "group",
  BUDGET_LIMITS: "savings",
  CREDIT_CARD_LIMIT: "credit_card",
  DAILY_SUMMARY: "today",
  WEEKLY_SUMMARY: "date_range",
  MONTHLY_SUMMARY: "calendar_month",
};

type PermissionState = NotificationPermission | "unsupported";

export function NotificationsSettings() {
  const prefs = usePreferencesStore((state) => state.notifications);
  const setNotifications = usePreferencesStore((state) => state.setNotifications);
  const [permission, setPermission] = useState<PermissionState>(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );
  const [testStatus, setTestStatus] = useState<string | null>(null);

  async function requestPermission() {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setPermission(result);
  }

  async function sendTest() {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const title = "One Family";
    const options: NotificationOptions = {
      body: "Notifications are working on this device.",
      icon: "/pwa-192x192.png",
      tag: "one-family-test",
    };
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration) {
        await registration.showNotification(title, options);
      } else {
        new Notification(title, options);
      }
      setTestStatus("Test notification sent.");
    } catch {
      setTestStatus("This browser does not allow notifications from this context.");
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold">Browser notifications</h2>
            <p className="text-sm text-on-surface-variant">
              Alerts, summaries, and limit warnings for this device.
            </p>
          </div>
          <span className="rounded-full bg-surface-high px-3 py-1 text-[10px] font-bold tracking-[0.12em] uppercase">
            {permission}
          </span>
        </div>
        {permission === "unsupported" ? (
          <p className="text-sm text-on-surface-variant">
            This browser does not support the Notifications API.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void requestPermission()}
              disabled={permission === "granted" || permission === "denied"}
              className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
            >
              {permission === "granted" ? "Permission granted" : "Enable notifications"}
            </button>
            <button
              type="button"
              onClick={() => void sendTest()}
              disabled={permission !== "granted"}
              className="rounded-full bg-primary-container px-4 py-2 text-sm font-bold text-on-primary-container disabled:opacity-50"
            >
              Send test
            </button>
          </div>
        )}
        {permission === "denied" ? (
          <p className="text-xs text-danger">
            Notifications are blocked for this site. Allow them in your browser settings.
          </p>
        ) : null}
        {testStatus ? <p className="text-xs text-on-surface-variant">{testStatus}</p> : null}
        <p className="text-xs text-on-surface-variant">
          Push notifications while the app is closed need a server-side push service and arrive
          in a later phase; these settings control in-app and open-tab notifications.
        </p>
      </Card>

      <Card className="divide-y divide-outline-variant/30 p-0">
        {NOTIFICATION_SUB_CATEGORY_ORDER.map((category) => {
          const meta = NOTIFICATION_SUB_CATEGORIES[category];
          const enabled = isNotificationSubCategoryEnabled(prefs, category);
          const summary = isSpendSummaryCategory(category);
          const time = getSummaryTime(prefs, category);
          return (
            <div key={category} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
                  <Icon name={SUB_CATEGORY_ICONS[category]} size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{meta.shortName}</p>
                  <p className="truncate text-xs text-on-surface-variant">{meta.description}</p>
                </div>
                <Switch
                  label={`${meta.shortName} notifications`}
                  checked={enabled}
                  onChange={(next) =>
                    setNotifications(withNotificationSubCategoryEnabled(prefs, category, next))
                  }
                />
              </div>

              {summary && enabled ? (
                <div className="mt-2 flex flex-wrap items-center gap-2 pl-12">
                  {category === "WEEKLY_SUMMARY" ? (
                    <select
                      aria-label="Weekly summary day"
                      value={prefs.weeklySummaryDayOfWeek}
                      onChange={(event) =>
                        setNotifications({
                          weeklySummaryDayOfWeek: Number(event.target.value),
                        })
                      }
                      className="rounded-xl border border-outline-variant/50 bg-surface-container px-2.5 py-1.5 text-xs font-semibold focus:outline-none"
                    >
                      {WEEKLY_DAY_OPTIONS.map((option) => (
                        <option key={option.day} value={option.day}>
                          {option.full}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <label className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                    At
                    <input
                      type="time"
                      aria-label={`${meta.shortName} time`}
                      value={`${String(time.hour).padStart(2, "0")}:${String(time.minute).padStart(2, "0")}`}
                      onChange={(event) => {
                        const [hour, minute] = event.target.value.split(":").map(Number);
                        if (Number.isFinite(hour) && Number.isFinite(minute)) {
                          setNotifications(withSummaryTime(prefs, category, hour, minute));
                        }
                      }}
                      className="rounded-xl border border-outline-variant/50 bg-surface-container px-2 py-1.5 font-mono text-xs focus:outline-none"
                    />
                    <span className="text-on-surface-variant/70">
                      ({formatClock12Hour(time.hour, time.minute)})
                    </span>
                  </label>
                </div>
              ) : null}

              {category === "CREDIT_CARD_LIMIT" && enabled ? (
                <label className="mt-2 flex items-center gap-2 pl-12 text-xs text-on-surface-variant">
                  Alert threshold
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={prefs.creditCardAlertThresholdPercent}
                    onChange={(event) =>
                      setNotifications({
                        creditCardAlertThresholdPercent: Math.min(
                          Math.max(Number(event.target.value) || 80, 1),
                          100,
                        ),
                      })
                    }
                    className="w-20 rounded-xl border border-outline-variant/50 bg-surface-container px-2 py-1.5 font-mono text-xs focus:outline-none"
                    aria-label="Credit card alert threshold percent"
                  />
                  %
                </label>
              ) : null}
            </div>
          );
        })}
      </Card>
    </div>
  );
}
