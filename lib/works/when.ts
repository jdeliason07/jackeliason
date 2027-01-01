/**
 * When something happened, as exactly as it's remembered: a year, a month, or a day.
 * Plain strings throughout, so no time zone can move a date.
 */

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar day, YYYY-MM-DD. */
export function isDay(value: string): boolean {
  const match = DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

/** "2026", "2026-07", or "2026-07-14". */
export function isWhen(value: string): boolean {
  if (/^[12]\d{3}$/.test(value)) return true;
  if (/^[12]\d{3}-(0[1-9]|1[0-2])$/.test(value)) return true;
  return /^[12]/.test(value) && isDay(value);
}

export const yearOf = (when: string) => when.slice(0, 4);

/** "2026-07" → "July 2026"; "2026" → "2026". */
export function formatWhen(when: string): string {
  const [year, month, day] = when.split("-").map(Number);
  if (!month) return String(year);
  return day ? `${MONTHS[month - 1]} ${day}, ${year}` : `${MONTHS[month - 1]} ${year}`;
}

type Dated = { happened?: string; until?: string; approximate?: boolean; period?: string };

/** How a work says when it happened: its own words first, then the dates, never more exact than they are. */
export function lifeLabel({ happened, until, approximate, period }: Dated): string {
  if (period) return period;
  if (!happened) return "";
  const span = until ? `${formatWhen(happened)} to ${formatWhen(until)}` : formatWhen(happened);
  return approximate ? `Around ${span}` : span;
}

/** Sorts by when it happened; a bare year or month comes before the days inside it. */
export const compareWhen = (a: string, b: string) => (a === b ? 0 : a < b ? -1 : 1);
