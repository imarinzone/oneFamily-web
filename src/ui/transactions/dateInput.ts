/** Date <input type="date"> helpers for the transaction dialog. */

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function toDateInputValue(millis: number): string {
  const date = new Date(millis);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Keeps the original time-of-day when the user picks a different date. */
export function fromDateInputValue(value: string, fallbackMillis: number): number {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return fallbackMillis;
  const fallback = new Date(fallbackMillis);
  return new Date(year, month - 1, day, fallback.getHours(), fallback.getMinutes()).getTime();
}
