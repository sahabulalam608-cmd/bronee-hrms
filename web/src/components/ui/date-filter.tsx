import { useMemo } from 'react';
import { Input, Select } from '@/components/ui/forms';
import { SearchInput } from '@/components/ui/data';
import { cn } from '@/lib/cn';
import {
  bdWeekRange,
  customRange,
  monthRange,
  recentMonthKeys,
  type DateRange,
} from '@/lib/date-range';
import { currentMonthKey, formatDate, formatMonthKey } from '@/lib/time';

/**
 * The date filter every HR list wears: this week (Saturday to Friday), this
 * month, a named month or a custom span — with a search for the employee.
 */
export function DateRangeFilter({
  range,
  onRangeChange,
  search = '',
  onSearchChange,
  months,
  searchPlaceholder = 'Search employee…',
  className,
}: {
  /** The active range. */
  range: DateRange;
  /** Called with the new range whenever the window changes. */
  onRangeChange: (next: DateRange) => void;
  /** The employee search text. */
  search?: string;
  /** Called with the employee search text. */
  onSearchChange?: (next: string) => void;
  /** The months offered in the list; the newest first. */
  months?: string[];
  searchPlaceholder?: string;
  className?: string;
}) {
  const list = useMemo(() => (months?.length ? months : recentMonthKeys(12)), [months]);
  const current = currentMonthKey();

  const options = useMemo(() => {
    const week = bdWeekRange();
    return [
      { value: 'week', label: `This week (${formatDate(week.from)} – ${formatDate(week.to)})` },
      { value: 'month', label: `This month (${formatMonthKey(current)})` },
      ...list.map((key) => ({ value: `m:${key}`, label: formatMonthKey(key) })),
      { value: 'custom', label: 'Custom range' },
    ];
  }, [list, current]);

  const value =
    range.mode === 'custom'
      ? 'custom'
      : range.mode === 'month'
        ? range.monthKey === current
          ? 'month'
          : `m:${range.monthKey}`
        : 'week';

  function change(next: string) {
    if (next === 'week') return onRangeChange(bdWeekRange());
    if (next === 'month') return onRangeChange(monthRange(current, true));
    if (next === 'custom') {
      return onRangeChange(customRange(range.from || range.to, range.to || range.from));
    }
    return onRangeChange(monthRange(next.slice(2), false));
  }

  return (
    <>
      <div className={cn('w-[235px]', className)}>
        <Select
          label="Period"
          value={value}
          onChange={(e) => change(e.target.value)}
          options={options}
        />
      </div>

      {range.mode === 'custom' && (
        <>
          <div className="w-[150px]">
            <Input
              label="From"
              type="date"
              value={range.from}
              max={range.to}
              onChange={(e) => onRangeChange(customRange(e.target.value, range.to))}
            />
          </div>
          <div className="w-[150px]">
            <Input
              label="To"
              type="date"
              value={range.to}
              min={range.from}
              onChange={(e) => onRangeChange(customRange(range.from, e.target.value))}
            />
          </div>
        </>
      )}

      {onSearchChange && (
        <SearchInput
          value={search}
          onChange={onSearchChange}
          placeholder={searchPlaceholder}
          className="min-w-[220px] flex-1"
        />
      )}
    </>
  );
}

/** The employee search used across the HR lists. */
export function matchesEmployee(
  query: string,
  fields: (string | null | undefined)[],
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return fields
    .filter((value): value is string => Boolean(value))
    .join(' ')
    .toLowerCase()
    .includes(needle);
}

/** The name of a CSV file that carries the range it was taken from. */
export function csvFilename(kind: string, range: DateRange): string {
  return `bronne-${kind}-${range.from}-to-${range.to}.csv`;
}
