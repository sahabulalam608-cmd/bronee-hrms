/**
 * BRONNE HRMS — the shared date range.
 *
 * Every HR list reads the same window: this week (Saturday to Friday), this
 * month, a named month or a custom span. The helpers live here so the pages,
 * the CSV exports and the tests all agree on what a range means.
 */

import { endOfWeek, startOfWeek } from '@shared/dates';
import { currentMonthKey, formatDate, formatMonthKey, todayBD } from './time';

export type DateRangeMode = 'week' | 'month' | 'custom';

export interface DateRange {
  /** Which preset produced the range. */
  mode: DateRangeMode;
  /** The month a month range belongs to (`YYYY-MM`); empty for a week. */
  monthKey: string;
  /** First day of the range (`YYYY-MM-DD`). */
  from: string;
  /** Last day of the range (`YYYY-MM-DD`). */
  to: string;
  /** A short label for the filter bar. */
  label: string;
}

/** The first Saturday on or before the given day. */
export function startOfBdWeek(dateKey: string): string {
  return startOfWeek(dateKey);
}

/** The Friday that closes the week the given day belongs to. */
export function endOfBdWeek(dateKey: string): string {
  return endOfWeek(dateKey);
}

/** The week that contains the given day, Saturday to Friday. */
export function bdWeekRange(dateKey = todayBD()): DateRange {
  const from = startOfWeek(dateKey);
  const to = endOfWeek(dateKey);
  return {
    mode: 'week',
    monthKey: '',
    from,
    to,
    label: `This week (${formatDate(from)} – ${formatDate(to)})`,
  };
}

/** A whole month, first day to last day. */
export function monthRange(monthKey: string, isCurrent = false): DateRange {
  const [year, month] = monthKey.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const from = `${monthKey}-01`;
  const to = `${monthKey}-${String(lastDay).padStart(2, '0')}`;
  return {
    mode: 'month',
    monthKey,
    from,
    to,
    label: isCurrent ? `This month (${formatMonthKey(monthKey)})` : formatMonthKey(monthKey),
  };
}

/** A custom span; the ends are swapped when they come the wrong way round. */
export function customRange(from: string, to: string): DateRange {
  const [start, end] = from <= to ? [from, to] : [to, from];
  return {
    mode: 'custom',
    monthKey: '',
    from: start,
    to: end,
    label: `Custom (${formatDate(start)} – ${formatDate(end)})`,
  };
}

/** The months a range touches, oldest first. */
export function monthsInRange(range: DateRange): string[] {
  const months: string[] = [];
  const last = range.to.slice(0, 7);
  let cursor = range.from.slice(0, 7);
  for (let guard = 0; guard < 60; guard += 1) {
    months.push(cursor);
    if (cursor === last) break;
    const [year, month] = cursor.split('-').map(Number);
    cursor = `${month === 12 ? year + 1 : year}-${String((month % 12) + 1).padStart(2, '0')}`;
  }
  return months;
}

/** The last `count` month keys, newest first. */
export function recentMonthKeys(count = 12): string[] {
  const list: string[] = [];
  const base = new Date();
  for (let i = 0; i < count; i += 1) {
    const date = new Date(base.getFullYear(), base.getMonth() - i, 1);
    list.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  }
  return list;
}

/** True when the day falls inside the range. */
export function inRange(day: string, range: DateRange): boolean {
  return day >= range.from && day <= range.to;
}

/** True when a span overlaps the range. */
export function overlapsRange(from: string, to: string, range: DateRange): boolean {
  return from <= range.to && to >= range.from;
}

/** The month key of a day. */
export function monthKeyOf(day: string): string {
  return day.slice(0, 7);
}

/** The current month range. */
export function currentMonthRange(): DateRange {
  const key = currentMonthKey();
  return monthRange(key, true);
}
