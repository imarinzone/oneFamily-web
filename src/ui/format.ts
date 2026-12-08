/** Small date/percent formatting helpers shared by the ledger pages. */

const SHORT_DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
});

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function formatDayLabel(millis: number, now = Date.now()): string {
  const date = new Date(millis);
  const diffDays = Math.round((startOfDay(new Date(now)) - startOfDay(date)) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return SHORT_DAY.format(date);
}

export function formatPercent(fraction: number): string {
  if (!Number.isFinite(fraction)) return "0%";
  return `${Math.round(fraction * 100)}%`;
}

const SMS_DATE_TIME = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatSmsDateTime(millis: number): string {
  if (!millis) return "";
  return SMS_DATE_TIME.format(new Date(millis));
}
