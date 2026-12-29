import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/hooks';
import { addDays, formatDate, formatWeekday, todayBD } from '@/lib/time';
import { cn } from '@/lib/cn';
import { shiftAccent } from '@/lib/status';
import { Input } from '@/components/ui/forms';
import { Badge, PageHeader, SectionCard } from '@/components/ui/primitives';
import { TEAM_ROSTER_MAX_DAYS } from '@shared/constants';
import type { RosterEntry } from '@shared/types';

export function RosterPage() {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [teamFrom, setTeamFrom] = useState(addDays(todayBD(), -1));
  const [teamTo, setTeamTo] = useState(addDays(todayBD(), TEAM_ROSTER_MAX_DAYS - 2));
  const { data, loading } = useAsync(() => api.employeeRoster(), []);
  const { data: teamRoster, loading: teamLoading } = useAsync(
    () => api.employeeTeamRoster(teamFrom, teamTo),
    [teamFrom, teamTo],
  );

  /** The days the server allowed — never more than seven. */
  const teamDays = useMemo(() => (teamRoster?.days ?? []).map((day) => day.date), [teamRoster]);

  const teamMembers = useMemo(() => {
    const names = new Map<string, { name: string; department: string }>();
    for (const day of teamRoster?.days ?? []) {
      for (const entry of day.entries) {
        if (!names.has(entry.employeeId)) {
          names.set(entry.employeeId, {
            name: entry.employeeName,
            department: entry.departmentName,
          });
        }
      }
    }
    return [...names.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [teamRoster]);

  const teamShifts = useMemo(() => {
    const map = new Map<string, Map<string, { code: string; name: string }>>();
    for (const day of teamRoster?.days ?? []) {
      for (const entry of day.entries) {
        if (!map.has(entry.employeeId)) map.set(entry.employeeId, new Map());
        map.get(entry.employeeId)!.set(day.date, {
          code: entry.shiftCode,
          name: entry.shiftName,
        });
      }
    }
    return map;
  }, [teamRoster]);

  /** Today and the six days that follow — the days the roster always covers. */
  const upcoming = useMemo(() => {
    const today = todayBD();
    return Array.from({ length: 7 }, (_, i) => addDays(today, i));
  }, []);

  /** Every published day before today, the newest first. */
  const earlier = useMemo(() => {
    const today = todayBD();
    return [...new Set((data?.entries ?? []).map((entry) => entry.date))]
      .filter((date) => date < today)
      .sort()
      .reverse();
  }, [data]);

  const entryFor = (date: string): RosterEntry | undefined =>
    data?.entries.find((e) => e.date === date);

  const team = selectedDate ? (data?.teamByDate[selectedDate] ?? []) : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roster"
        subtitle="Your published schedule and the team view for each day"
        actions={
          <Link to="/employee/leave" className="btn-secondary btn-sm">
            <CalendarDays size={15} />
            Request a roster change
          </Link>
        }
      />

      <SectionCard
        title="Your next 7 days"
        subtitle="Today and the six days that follow"
        padded={false}
      >
        {loading ? (
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="skeleton h-28 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {upcoming.map((date) => {
              const entry = entryFor(date);
              const off = entry?.offDay ?? true;
              const accent = shiftAccent(entry?.shiftCode ?? 'OFF');
              const isSelected = selectedDate === date;
              return (
                <button
                  key={date}
                  type="button"
                  onClick={() => setSelectedDate(isSelected ? null : date)}
                  className={cn(
                    'group relative overflow-hidden rounded-xl border p-3.5 text-left transition-all duration-150',
                    isSelected
                      ? 'border-brand-400 bg-brand-50/60 shadow-lift'
                      : 'border-line bg-surface hover:border-line-strong hover:shadow-card',
                  )}
                >
                  <span
                    className="absolute inset-x-0 top-0 h-[3px]"
                    style={{ background: off ? '#cbd5e1' : accent }}
                  />
                  <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-faint">
                    {formatWeekday(`${date}T12:00:00Z`)}
                  </p>
                  <p className="mt-0.5 text-[15px] font-semibold text-ink">{formatDate(date)}</p>
                  <p
                    className="mt-2 truncate text-[12.5px] font-medium"
                    style={{ color: off ? '#94a3b8' : accent }}
                  >
                    {!entry ? 'No roster yet' : off ? 'Off' : entry.shiftName}
                  </p>
                  {!entry ? (
                    <Badge tone="neutral" className="mt-2">
                      Not published
                    </Badge>
                  ) : entry.offDay ? (
                    <Badge tone="neutral" className="mt-2">
                      Off day
                    </Badge>
                  ) : (
                    <Badge tone="brand" className="mt-2">
                      {entry.shiftCode === 'LATE_EVENING' ? 'Work From Home' : 'Assigned'}
                    </Badge>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Earlier days"
        subtitle="Every published roster day before today"
        padded={false}
        numberingToggle
      >
        {loading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-9 rounded-lg" />
            ))}
          </div>
        ) : earlier.length === 0 ? (
          <p className="px-5 py-10 text-center text-[13px] text-ink-faint">
            No earlier published roster is available for you yet.
          </p>
        ) : (
          <ul className="serial-list divide-y divide-line">
            {earlier.map((date) => {
              const entry = entryFor(date);
              const off = entry?.offDay ?? true;
              const accent = shiftAccent(entry?.shiftCode ?? 'OFF');
              return (
                <li key={date} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <span className="w-[150px] shrink-0 text-[13px] font-medium text-ink">
                    {formatDate(date)}
                  </span>
                  <span className="text-[12px] text-ink-faint">{formatWeekday(date)}</span>
                  <span
                    className="ml-auto text-[12.5px] font-medium"
                    style={{ color: off ? '#94a3b8' : accent }}
                  >
                    {off ? 'Off' : (entry?.shiftName ?? '—')}
                  </span>
                  {off ? (
                    <Badge tone="neutral">Off day</Badge>
                  ) : (
                    <Badge tone="brand">
                      {entry?.shiftCode === 'LATE_EVENING' ? 'Work From Home' : 'Assigned'}
                    </Badge>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <SectionCard
        title="Team roster"
        subtitle={
          teamRoster
            ? `${teamRoster.departmentName} · ${formatDate(teamRoster.from)} – ${formatDate(
                teamRoster.to,
              )}`
            : 'Your team roster'
        }
        padded={false}
        numberingToggle
      >
        <div className="border-b border-line p-4">
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="w-[150px]">
              <Input
                label="From"
                type="date"
                value={teamFrom}
                onChange={(e) => setTeamFrom(e.target.value)}
              />
            </div>
            <div className="w-[150px]">
              <Input
                label="To"
                type="date"
                value={teamTo}
                min={teamFrom}
                max={addDays(teamFrom, TEAM_ROSTER_MAX_DAYS - 1)}
                onChange={(e) => setTeamTo(e.target.value)}
              />
            </div>
          </div>
        </div>

        {teamLoading ? (
          <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="skeleton h-20 rounded-xl" />
            ))}
          </div>
        ) : teamMembers.length === 0 ? (
          <p className="px-5 py-10 text-center text-[13px] text-ink-faint">
            No published roster for your team in this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr className="table-head">
                  <th className="sticky left-0 z-10 min-w-[200px] bg-surface-raised px-4 py-2.5 text-left uppercase tracking-[0.08em]">
                    Team member
                  </th>
                  {teamDays.map((date) => (
                    <th
                      key={date}
                      className="min-w-[112px] whitespace-nowrap px-2 py-2.5 text-center"
                    >
                      <span className="block uppercase tracking-[0.08em] text-ink-soft">
                        {formatWeekday(date)}
                      </span>
                      <span className="block font-mono text-[11.5px] font-normal text-ink-muted">
                        {date.slice(5)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {teamMembers.map(([id, person]) => (
                  <tr key={id} className="table-row">
                    <td className="sticky left-0 z-10 bg-surface px-4 py-2.5">
                      <p className="truncate text-[13px] font-medium text-ink">{person.name}</p>
                      <p className="truncate text-[11.5px] text-ink-faint">{person.department}</p>
                    </td>
                    {teamDays.map((date) => {
                      const shift = teamShifts.get(id)?.get(date);
                      const accent = shiftAccent((shift?.code ?? 'OFF') as never);
                      const label =
                        !shift || shift.code === 'OFF'
                          ? 'Off'
                          : shift.name.replace(/ \(.*\)/, '');
                      return (
                        <td key={date} className="px-2 py-2 text-center">
                          <span
                            className="inline-flex w-full items-center justify-center rounded-lg border px-2 py-1.5 text-[12px] font-medium"
                            style={{
                              color: shift && shift.code !== 'OFF' ? accent : '#64748b',
                              borderColor: shift && shift.code !== 'OFF' ? `${accent}33` : '#e7e9f2',
                              backgroundColor:
                                shift && shift.code !== 'OFF' ? `${accent}0d` : '#f8fafc',
                            }}
                          >
                            {label}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {selectedDate && (
        <SectionCard
          title={`Team shift overview — ${formatDate(selectedDate)}`}
          subtitle="Shifts only. Personal details of other employees are never shown."
          numberingToggle
          action={
            <button type="button" className="btn-ghost btn-sm" onClick={() => setSelectedDate(null)}>
              Close
            </button>
          }
          padded={false}
        >
          <ul className="serial-list divide-y divide-line">
            {team.map((member) => (
              <li key={member.employeeName} className="flex items-center gap-3 px-5 py-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: shiftAccent(member.shiftCode) }}
                />
                <span className="min-w-0 flex-1 truncate text-[13px] text-ink-soft">
                  {member.employeeName}
                </span>
                <span className="hidden text-[12px] text-ink-faint sm:block">{member.departmentName}</span>
                <span
                  className="shrink-0 text-[12.5px] font-medium"
                  style={{ color: shiftAccent(member.shiftCode) }}
                >
                  {member.shiftCode === 'OFF' ? 'Off' : member.shiftName.replace(/ \(.*\)/, '')}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      <SectionCard title="Published rosters" padded={false}
        numberingToggle
      >
        <ul className="serial-list divide-y divide-line">
          {(data?.versions ?? []).map((version) => (
            <li key={version.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <Badge tone="brand">v{version.version}</Badge>
              <span className="text-[13px] text-ink-soft">
                {formatDate(version.startDate)} — {formatDate(version.endDate)}
              </span>
              <Badge tone="ok" className="ml-auto">
                Published
              </Badge>
              {version.publishedAt && (
                <span className="text-[12px] text-ink-faint">
                  Published {formatDate(version.publishedAt)}
                </span>
              )}
            </li>
          ))}
          {!data?.versions.length && (
            <li className="px-5 py-10 text-center text-[13px] text-ink-faint">
              No published rosters yet.
            </li>
          )}
        </ul>
      </SectionCard>

      <div className="flex items-center gap-2 text-[12px] text-ink-faint">
        <Users size={13} />
        Team shift data is visible for coordination only — no private employee information is
        exposed, and it never covers more than eight days.
      </div>
    </div>
  );
}
