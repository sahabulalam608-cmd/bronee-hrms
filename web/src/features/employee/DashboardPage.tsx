import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Coffee,
  LogIn,
  LogOut,
  PlayCircle,
  ShieldCheck,
  Timer,
  Wallet,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAsync, useNow } from '@/lib/hooks';
import { getPosition } from '@/lib/geo';
import { cn } from '@/lib/cn';
import { formatDate, formatDuration, formatHoursMinutes, formatTime } from '@/lib/time';
import { useToast } from '@/components/ui/overlay';
import { Alert } from '@/components/ui/forms';
import { Avatar, Badge, PageHeader, ProgressRing, SectionCard, StatCard } from '@/components/ui/primitives';
import { SHIFT_BY_CODE } from '@shared/constants';
import type { EmployeeDashboard } from '@shared/types';

export function DashboardPage() {
  const toast = useToast();
  const now = useNow(1000);
  const [busy, setBusy] = useState<string | null>(null);
  const { data, loading, reload, error } = useAsync<EmployeeDashboard>(
    () => api.employeeDashboard(),
    [],
  );

  useEffect(() => {
    if (!data) return;
    const timer = window.setInterval(() => reload(), 60_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(data)]);

  const liveSeconds = useMemo(() => {
    if (!data?.today.workingStart || data.today.clockOut) {
      return data?.today.totalWorkingSeconds ?? 0;
    }
    const elapsed = Math.floor((now - new Date(data.today.workingStart).getTime()) / 1000);
    return Math.max(0, elapsed - (data.today.totalBreakSeconds || 0));
  }, [data, now]);

  const shift = data ? SHIFT_BY_CODE[data.today.shiftCode] : null;
  const leave = data?.leave ?? { balances: [], taken: [] };

  async function doPunchIn() {
    setBusy('punch');
    try {
      const result = await api.punchIn();
      toast.success('Punched in', result.message);
      reload();
    } catch (err) {
      toast.error('Punch in failed', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function doClockIn() {
    setBusy('in');
    try {
      const position = await getPosition();
      const result = await api.clockIn({
        latitude: position?.latitude ?? null,
        longitude: position?.longitude ?? null,
        accuracy: position?.accuracy ?? null,
      });
      if (result.verification === 'SUCCESS') {
        toast.success('Clocked in', result.message);
      } else {
        toast.warning('Verification failed', result.message);
      }
      reload();
    } catch (err) {
      toast.error('Clock in failed', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function doClockOut() {
    setBusy('out');
    try {
      const result = await api.clockOut();
      toast.success('Clocked out', result.message);
      reload();
    } catch (err) {
      toast.error('Clock out failed', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  async function toggleBreak() {
    setBusy('break');
    try {
      if (data?.today.onBreak) {
        await api.endBreak();
        toast.success('Break ended', 'Working time has resumed.');
      } else {
        await api.startBreak();
        toast.info('Break started', 'Break time is never counted as working time.');
      }
      reload();
    } catch (err) {
      toast.error('Break update failed', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <DashboardSkeleton />;
  if (error || !data) {
    return (
      <Alert tone="bad" title="Could not load the dashboard">
        {error ?? 'Unknown error.'}
      </Alert>
    );
  }

  const { user, today, month, recentActivity, quickAccess } = data;
  const working = today.working;
  const shiftProgress = shift
    ? Math.min(
        1,
        Math.max(
          0,
          (liveSeconds / 60) /
            Math.max(
              1,
              shift.endMinutes -
                shift.startMinutes +
                (shift.endNextDay ? 1440 : 0) +
                0,
            ),
          ),
        )
    : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Good ${greeting()}, ${user.fullName.split(' ')[0]}`}
        subtitle={`${formatDate(new Date())} · ${user.designation}`}
        actions={
          <Link to="/employee/roster" className="btn-secondary btn-sm">
            <CalendarDays size={15} />
            View roster
          </Link>
        }
      />

      {/* ---------------- welcome ---------------- */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="card overflow-hidden"
      >
        <div className="flex flex-wrap items-center gap-4 border-b border-line bg-[linear-gradient(110deg,#faf9ff,#ffffff_60%)] px-5 py-4">
          <Avatar name={user.fullName} size={52} />
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold tracking-[-0.015em] text-ink">{user.fullName}</p>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              {user.employeeId} · {user.designation}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{user.departmentName}</Badge>
            {user.subDepartmentName && <Badge tone="neutral">{user.subDepartmentName}</Badge>}
            <Badge tone="info" dot>
              {user.shiftName}
            </Badge>
          </div>
        </div>

        {/* ---------------- live attendance ---------------- */}
        <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,320px)_1fr]">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-surface-sunken px-5 py-6">
            <ProgressRing
              progress={shiftProgress}
              size={150}
              stroke={10}
              barClass={working ? 'text-brand-600' : 'text-line-strong'}
            >
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-ink-faint">
                  {working
                    ? 'Working'
                    : today.onBreak
                      ? 'On break'
                      : today.workingStart
                        ? 'Clocked in'
                        : today.punchIn
                          ? 'Punched in'
                          : 'Not started'}
                </p>
                <p className="mt-1 font-mono text-[27px] font-semibold leading-none tabular-nums text-ink">
                  {formatDuration(liveSeconds).slice(0, 5)}
                </p>
                <p className="mt-1 text-[11px] text-ink-faint">
                  {today.onBreak ? 'Break running' : 'Live working timer'}
                </p>
              </div>
            </ProgressRing>

            {/* The duty starts with a Punch In and continues with a Clock In. */}
            <ol className="mt-4 flex w-full items-center gap-2" aria-label="Duty steps">
              {[
                { key: 'punch', label: 'Punch In', done: Boolean(today.punchIn) },
                { key: 'clock', label: 'Clock In', done: Boolean(today.workingStart) },
              ].map((step, index) => (
                <li key={step.key} className="flex flex-1 items-center gap-2">
                  <span
                    className={cn(
                      'grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold',
                      step.done
                        ? 'bg-ok text-white'
                        : today.punchIn && index === 1
                          ? 'bg-brand-600 text-white'
                          : 'bg-surface-sunken text-ink-faint',
                    )}
                  >
                    {index + 1}
                  </span>
                  <span
                    className={cn(
                      'text-[12px] font-medium',
                      step.done || (today.punchIn && index === 1) ? 'text-ink' : 'text-ink-faint',
                    )}
                  >
                    {step.label}
                  </span>
                  {index === 0 && (
                    <span aria-hidden className="h-px flex-1 bg-line" />
                  )}
                </li>
              ))}
            </ol>

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {!today.punchIn && (
                <button type="button" className="btn-primary btn-sm" onClick={doPunchIn} disabled={busy !== null}>
                  <LogIn size={15} />
                  {busy === 'punch' ? 'Punching in…' : 'Punch In'}
                </button>
              )}
              {today.punchIn && !today.workingStart && !today.clockOut && (
                <button type="button" className="btn-primary btn-sm" onClick={doClockIn} disabled={busy !== null}>
                  <Timer size={15} />
                  {busy === 'in' ? 'Verifying…' : 'Clock In'}
                </button>
              )}
              {today.punchIn && !today.clockOut && (
                <>
                  <button type="button" className="btn-secondary btn-sm" onClick={toggleBreak} disabled={busy !== null}>
                    {today.onBreak ? <PlayCircle size={15} /> : <Coffee size={15} />}
                    {today.onBreak ? 'Resume working' : 'Take break'}
                  </button>
                  <button type="button" className="btn-secondary btn-sm" onClick={doClockOut} disabled={busy !== null}>
                    <LogOut size={15} />
                    {busy === 'out' ? 'Closing…' : 'Clock Out'}
                  </button>
                </>
              )}
              {today.clockOut && (
                <span className="chip-ok">
                  <CheckCircle2 size={13} />
                  Duty closed
                </span>
              )}
            </div>

            {today.verificationResult === 'FAILED' && (
              <Alert tone="bad" className="mt-4 w-full text-left">
                Verification failed — the working timer stays stopped until an HR review or
                exception approval.
              </Alert>
            )}
            {today.verificationResult === 'SUCCESS' && today.verificationMethod !== 'NONE' && (
              <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-ink-faint">
                <ShieldCheck size={13} className="text-ok" />
                Verified via {today.verificationMethod === 'OFFICE_IP' ? 'office network' : 'office GPS'}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <SectionCard title="Today's summary" className="sm:col-span-2" padded={false}>
              <div className="grid grid-cols-2 divide-x divide-line sm:grid-cols-4">
                {[
                  {
                    label: 'Total working time',
                    value: formatHoursMinutes(today.totalWorkingSeconds),
                    icon: <Timer size={15} />,
                  },
                  {
                    label: 'Total break time',
                    value: formatHoursMinutes(today.totalBreakSeconds),
                    icon: <Coffee size={15} />,
                  },
                  {
                    label: 'Break sessions',
                    value: String(today.breakSessions),
                    icon: <ClipboardList size={15} />,
                  },
                  {
                    label: 'Attendance status',
                    value: today.attendanceStatus,
                    icon: <CheckCircle2 size={15} />,
                    tone: today.attendanceStatus === 'Verified' ? 'ok' : 'warn',
                  },
                ].map((item) => (
                  <div key={item.label} className="px-4 py-4">
                    <p className="flex items-center gap-1.5 text-[11.5px] text-ink-faint">
                      <span className="text-ink-faint">{item.icon}</span>
                      {item.label}
                    </p>
                    <p
                      className={cn(
                        'mt-1.5 text-[16px] font-semibold tracking-[-0.01em]',
                        item.tone === 'ok' ? 'text-ok' : item.tone === 'warn' ? 'text-warn' : 'text-ink',
                      )}
                    >
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard title="Monthly summary" padded={false}>
              <div className="divide-y divide-line">
                {[
                  ['This month working hours', formatHoursMinutes(month.totalWorkingSeconds)],
                  ['This month break hours', formatHoursMinutes(month.totalBreakSeconds)],
                  ['Total overtime hours', formatHoursMinutes(month.totalOvertimeSeconds)],
                  ['Monthly late days', `${month.lateDays} day${month.lateDays === 1 ? '' : 's'}`],
                  ['Completed tasks', String(month.completedTasks)],
                  ['Pending tasks', String(month.pendingTasks)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between px-5 py-2.5">
                    <span className="text-[12.5px] text-ink-muted">{label}</span>
                    <span className="text-[13px] font-semibold text-ink">{value}</span>
                  </div>
                ))}
              </div>
              <p className="border-t border-line bg-surface-raised px-5 py-2.5 text-[11px] text-ink-faint">
                Attendance bonus amounts are only visible to HR.
              </p>
            </SectionCard>

            <SectionCard title="Recent activity" padded={false}>
              <div className="divide-y divide-line">
                {[
                  ['Last duty date', recentActivity.lastDutyDate ? formatDate(recentActivity.lastDutyDate) : '—'],
                  ['Last clock in', formatTime(recentActivity.lastClockIn)],
                  ['Last clock out', formatTime(recentActivity.lastClockOut)],
                  ['Last break start', formatTime(recentActivity.lastBreakStart)],
                  ['Last break end', formatTime(recentActivity.lastBreakEnd)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between px-5 py-2.5">
                    <span className="text-[12.5px] text-ink-muted">{label}</span>
                    <span className="text-[13px] font-medium text-ink">{value}</span>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </div>
      </motion.section>

      {/* ---------------- quick access ---------------- */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Pending tasks"
          value={quickAccess.pendingTasks}
          icon={<ClipboardList size={17} />}
          hint="Assigned to you"
        />
        <StatCard
          label="Notifications"
          value={quickAccess.unreadNotifications}
          icon={<BellRing size={17} />}
          tone="warn"
          hint="Unread items"
        />
        <StatCard
          label="Current shift"
          value={quickAccess.currentRoster?.shiftName ?? 'Not scheduled'}
          icon={<BriefcaseBusiness size={17} />}
          tone="ok"
          hint={quickAccess.currentRoster ? formatDate(quickAccess.currentRoster.date) : 'No roster entry'}
        />
      </div>

      {/* ---------------- leave ---------------- */}
      <SectionCard
        title="Leave"
        subtitle="Your leave balance and the leave you have taken"
        padded={false}
        numberingToggle
      >
        <div className="divide-y divide-line">
          {leave.balances.map((row) => (
            <div key={row.type} className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="text-[13.5px] font-medium text-ink">{row.type}</span>
              <span className="text-[13px] text-ink-soft">
                {row.remaining === null
                  ? `${row.used} days taken`
                  : `${row.remaining} days left`}
                {row.remaining !== null && (
                  <span className="ml-1 text-[12px] text-ink-faint">
                    {`${row.used} of ${row.entitlement} used`}
                  </span>
                )}
              </span>
            </div>
          ))}
          {leave.taken.map((row, i) => (
            <div key={`${row.type}-${row.fromDate ?? 'x'}-${i}`} className="px-5 py-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13.5px] font-medium text-ink">{row.type}</span>
                <span className="text-[13px] text-ink-soft">{row.days} days taken</span>
              </div>
              {row.reason && (
                <p className="mt-1 text-[12.5px] leading-relaxed text-ink-muted">{row.reason}</p>
              )}
              <p className="mt-1 text-[11.5px] text-ink-faint">
                {formatDate(row.fromDate)} — {formatDate(row.toDate)} · {row.status}
              </p>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* ---------------- upcoming deadlines ---------------- */}
      <SectionCard
        title="Upcoming deadlines"
        subtitle="Your nearest task due dates"
        numberingToggle
        action={
          <Link to="/employee/tasks" className="btn-ghost btn-sm">
            All tasks
            <ArrowRight size={14} />
          </Link>
        }
        padded={false}
      >
        {quickAccess.upcomingDeadlines.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13px] text-ink-faint">No upcoming deadlines.</p>
        ) : (
          <ul className="serial-list divide-y divide-line">
            {quickAccess.upcomingDeadlines.map((deadline) => (
              <li key={deadline.taskId} className="flex items-center gap-3 px-5 py-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-sunken text-ink-faint">
                  <CalendarClock size={15} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">
                  {deadline.name}
                </span>
                <span className="shrink-0 text-[12.5px] text-ink-muted">{formatDate(deadline.dueDate)}</span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

    </div>
  );
}

function greeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', hour12: false }).format(
      new Date(),
    ),
  );
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="skeleton h-9 w-72" />
      <div className="skeleton h-64 w-full rounded-2xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton h-28 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export { Wallet };
