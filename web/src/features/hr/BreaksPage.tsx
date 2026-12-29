import { useMemo, useState } from 'react';
import { Coffee, Download, Hourglass, Timer, UserCheck } from 'lucide-react';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { formatDate, formatHoursMinutes, formatTime } from '@/lib/time';
import { formatNumber } from '@/lib/format';
import { downloadCsv, toCsv } from '@/lib/csv';
import { currentMonthRange, recentMonthKeys, type DateRange } from '@/lib/date-range';
import { csvFilename, DateRangeFilter, matchesEmployee } from '@/components/ui/date-filter';
import { Alert } from '@/components/ui/forms';
import { Badge, PageHeader, SectionCard, StatCard } from '@/components/ui/primitives';
import { DataTable, FilterBar } from '@/components/ui/data';
import type { BreakRecord } from '@shared/types';

type Row<T> = { [K in keyof T]: T[K] };
type BreakRow = Row<BreakRecord>;

export function BreaksPage() {
  const [range, setRange] = useState<DateRange>(currentMonthRange());
  const [query, setQuery] = useState('');

  const { data, loading, error } = useAsync(
    () => api.hrBreaks(undefined, range.from, range.to),
    [range.from, range.to],
  );

  const months = useMemo(() => recentMonthKeys(12), []);

  const rows = useMemo(() => {
    const all = (data ?? []) as BreakRow[];
    return all.filter((record) =>
      matchesEmployee(query, [
        record.employeeName,
        record.employeeCode,
        record.departmentName,
        record.email,
        record.designation,
      ]),
    );
  }, [data, query]);

  function downloadCsvFile() {
    const csv = toCsv(
      ['Employee', 'Employee ID', 'Department', 'Designation', 'Email', 'Date', 'Break start', 'Break end', 'Duration', 'Closed by'],
      rows.map((record) => [
        record.employeeName,
        record.employeeCode,
        record.departmentName,
        record.designation ?? '',
        record.email ?? '',
        record.workDate,
        record.startAt,
        record.endAt ?? '',
        formatHoursMinutes(record.durationSeconds),
        record.closedBy,
      ]),
    );
    downloadCsv(csvFilename('breaks', range), csv);
  }

  const stats = useMemo(() => {
    const all = (data ?? []) as BreakRow[];
    const totalSeconds = all.reduce((sum, record) => sum + record.durationSeconds, 0);
    const longest = all.reduce((max, record) => Math.max(max, record.durationSeconds), 0);
    return {
      sessions: all.length,
      totalSeconds,
      longest,
      open: all.filter((record) => !record.endAt).length,
      employees: new Set(all.map((record) => record.employeeId)).size,
    };
  }, [data]);

  const columns = [
    {
      key: 'employeeName',
      header: 'Employee',
      render: (record: BreakRow) => (
        <span className="text-[13.5px] font-medium text-ink">{record.employeeName}</span>
      ),
    },
    {
      key: 'workDate',
      header: 'Date',
      render: (record: BreakRow) => (
        <span className="text-[13px] text-ink-muted">{formatDate(record.workDate)}</span>
      ),
    },
    {
      key: 'startAt',
      header: 'Break start',
      render: (record: BreakRow) => (
        <span className="text-[13px] text-ink-soft">{formatTime(record.startAt)}</span>
      ),
    },
    {
      key: 'endAt',
      header: 'Break end',
      render: (record: BreakRow) => (
        <span className="text-[13px] text-ink-soft">{record.endAt ? formatTime(record.endAt) : 'Running'}</span>
      ),
    },
    {
      key: 'durationSeconds',
      header: 'Duration',
      align: 'right' as const,
      render: (record: BreakRow) => (
        <span className="font-mono text-[13px] tabular-nums text-ink">
          {formatHoursMinutes(record.durationSeconds)}
        </span>
      ),
    },
    {
      key: 'closedBy',
      header: 'Closed by',
      render: (record: BreakRow) => (
        <Badge tone={record.closedBy === 'SYSTEM' ? 'info' : 'neutral'}>
          {record.closedBy === 'SYSTEM' ? 'Automatic' : 'Employee'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Break Records"
        subtitle="Every break session with start, end and duration. Break time is never counted as working time."
        actions={
          <button type="button" className="btn-secondary btn-sm" onClick={downloadCsvFile}>
            <Download size={15} />
            Download CSV
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Break sessions" value={formatNumber(stats.sessions)} icon={<Coffee size={17} />} />
        <StatCard
          label="Total break time"
          value={formatHoursMinutes(stats.totalSeconds)}
          tone="info"
          icon={<Hourglass size={17} />}
        />
        <StatCard
          label="Longest break"
          value={formatHoursMinutes(stats.longest)}
          tone="warn"
          icon={<Timer size={17} />}
        />
        <StatCard
          label="Employees on break"
          value={formatNumber(stats.employees)}
          hint={`${stats.open} session(s) still running`}
          icon={<UserCheck size={17} />}
        />
      </div>

      {error && (
        <Alert tone="bad" title="Could not load break records">
          {error}
        </Alert>
      )}

      <SectionCard
        title="Break register"
        subtitle={`${range.label} · ${rows.length} sessions`}
        padded={false}
        numberingToggle
      >
        <div className="border-b border-line p-4">
          <FilterBar>
            <DateRangeFilter
              range={range}
              onRangeChange={setRange}
              months={months}
              search={query}
              onSearchChange={setQuery}
              searchPlaceholder="Search employee, ID, email or designation"
            />
          </FilterBar>
        </div>
        <DataTable<BreakRow>
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          loading={loading}
          emptyTitle="No break records for this period"
          emptyDescription="Break sessions appear here as soon as an employee starts and ends a break."
          emptyIcon={<Coffee size={22} />}
        />
      </SectionCard>
    </div>
  );
}
