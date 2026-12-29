/**
 * BRONNE HRMS — shared date arithmetic.
 *
 * The web app and the Worker both need the same week and the same clamp, so
 * the helpers live here instead of inside the frontend alone.
 */

/** Add days to a `YYYY-MM-DD` key. */
export function addDaysKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Inclusive day count between two `YYYY-MM-DD` keys. */
export function daysBetweenKeys(from: string, to: string): number {
  const start = new Date(`${from}T00:00:00Z`).getTime();
  const end = new Date(`${to}T00:00:00Z`).getTime();
  return Math.floor((end - start) / 86400000) + 1;
}

/** The first Saturday on or before the given day. */
export function startOfWeek(dateKey: string): string {
  const day = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
  // Saturday opens the week, so it is zero days back.
  return addDaysKey(dateKey, -((day + 1) % 7));
}

/** The Friday that closes the week the given day belongs to. */
export function endOfWeek(dateKey: string): string {
  return addDaysKey(startOfWeek(dateKey), 6);
}

/**
 * Clamps a span to at most `maxDays` days, counted from its start.
 * The team roster uses it: an employee may read eight days only.
 */
export function clampSpan(from: string, to: string, maxDays: number): { from: string; to: string } {
  const start = from <= to ? from : to;
  const end = from <= to ? to : from;
  if (daysBetweenKeys(start, end) <= maxDays) return { from: start, to: end };
  return { from: start, to: addDaysKey(start, maxDays - 1) };
}

/** True when the day falls inside the span. */
export function withinRange(day: string, from: string, to: string): boolean {
  return day >= from && day <= to;
}

/** True when a span overlaps another span. */
export function overlapsRange(from: string, to: string, rangeFrom: string, rangeTo: string): boolean {
  return from <= rangeTo && to >= rangeFrom;
}
