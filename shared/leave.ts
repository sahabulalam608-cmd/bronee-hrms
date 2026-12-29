/**
 * BRONNE HRMS — leave rules shared by the web app and the Worker.
 *
 * The leave page and the employee dashboard read the same rows: the three
 * tracked leave types (Weekly Off, Sick Leave, Casual Leave) plus every
 * Unpaid / Others application the employee has taken or applied for.
 */

import {
  DASHBOARD_LEAVE_TYPES,
  LEAVE_ENTITLEMENT,
  LEAVE_DETAIL_TYPES,
  UNLIMITED_LEAVE_TYPES,
} from './constants';
import type { LeaveBalance, LeaveTaken } from './types';

/** The shape a leave application needs to be summarised. */
export interface LeaveLike {
  leaveType: string;
  totalDays: number;
  status: string;
  reason?: string | null;
  fromDate?: string | null;
  toDate?: string | null;
}

/** True when the chosen leave type needs a written detail before submitting. */
export function leaveNeedsDetail(type: string): boolean {
  return (LEAVE_DETAIL_TYPES as readonly string[]).includes(type);
}

/** True when the leave type carries no balance limit. */
export function isUnlimitedLeave(type: string): boolean {
  return (UNLIMITED_LEAVE_TYPES as readonly string[]).includes(type);
}

/**
 * The tracked leave rows.
 *
 * `entitlement` and `remaining` are `null` for a type that carries no
 * allowance (Weekly Off) — only the days taken are reported for it.
 */
export function leaveBalanceRows(applications: LeaveLike[]): LeaveBalance[] {
  return DASHBOARD_LEAVE_TYPES.map((type) => {
    const used = applications
      .filter((l) => l.leaveType === type && l.status === 'Approved')
      .reduce((sum, l) => sum + l.totalDays, 0);
    const entitlement = LEAVE_ENTITLEMENT[type];
    if (!entitlement) return { type, entitlement: null, used, remaining: null };
    return { type, entitlement, used, remaining: Math.max(0, entitlement - used) };
  });
}

/**
 * Every Unpaid / Others application — approved or still applied for.
 * A declined application never became leave, so it is left out.
 */
export function leaveTakenRows(applications: LeaveLike[]): LeaveTaken[] {
  return applications
    .filter((l) => isUnlimitedLeave(l.leaveType) && l.status !== 'Declined')
    .map((l) => ({
      type: l.leaveType,
      days: l.totalDays,
      reason: l.reason ?? '',
      fromDate: l.fromDate ?? null,
      toDate: l.toDate ?? null,
      status: l.status as LeaveTaken['status'],
    }))
    .sort((a, b) => (b.fromDate ?? '').localeCompare(a.fromDate ?? ''));
}
