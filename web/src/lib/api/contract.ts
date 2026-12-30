/**
 * BRONNE HRMS — frontend API contract.
 *
 * The web app never talks to the database directly. It talks to this
 * interface, which has two implementations:
 *   • `localAdapter` — a complete in-browser implementation of the same
 *     contract, seeded with real BRONNE data (demo / offline mode).
 *   • `httpAdapter` — talks to the Cloudflare Worker (`/api/*`).
 *
 * Swapping between them is a single environment switch, so the UI code is
 * identical in both modes.
 */

import type {
  Announcement,
  AttendanceRecord,
  AuditLog,
  BreakRecord,
  ClockInResult,
  CompanySettings,
  Department,
  Designation,
  Employee,
  EmployeeDashboard,
  HrDashboard,
  LeaveApplication,
  LeaveBalance,
  LeaveTaken,
  Notification,
  OvertimeRequest,
  PasswordResetTicket,
  PunchInResult,
  RosterChangeRequest,
  RosterEntry,
  RosterSummary,
  SalaryRecord,
  SessionUser,
  SignupForm,
  Task,
  TeamRosterPayload,
} from '@shared/types';
import type { DbShape, PendingSignup, SignupSheetRow, SyncLogEntry } from './db-types';

export interface AttendanceSummary {
  records: AttendanceRecord[];
  totalPresent: number;
  totalAbsent: number;
  totalLate: number;
  totalOnLeave: number;
  totalPendingReview: number;
}

export interface RosterPayload {
  versions: RosterSummary[];
  entries: RosterEntry[];
  /** Team view of the same day — other employees' shifts only. */
  teamByDate: Record<string, { employeeName: string; shiftCode: string; shiftName: string; departmentName: string }[]>;
  unreadUpdates: number;
}

export interface StaffingCheckRow {
  departmentName: string;
  shiftCode: string;
  date: string;
  required: number;
  assigned: number;
  shortfall: number;
}

export interface RosterConflict {
  type: 'STAFFING' | 'DOUBLE_ASSIGNMENT';
  message: string;
  severity: 'warning' | 'error';
}

export interface SyncStatus {
  connected: boolean;
  lastSyncAt: string | null;
  sheets: { id: string; name: string; tabs: string[]; url: string }[];
  pendingSync: number;
  errors: string[];
}

export type { LeaveBalance, LeaveTaken };

export interface ApiClient {
  /* ---------------- auth ---------------- */
  login(email: string, password: string): Promise<{ user: SessionUser; token: string }>;
  submitSignup(form: SignupForm): Promise<{ status: 'Pending' }>;
  requestPasswordReset(email: string): Promise<{ sent: boolean }>;
  resetPassword(email: string, code: string, password: string): Promise<{ ok: boolean }>;
  me(): Promise<SessionUser | null>;
  logout(): Promise<void>;

  /* ---------------- employee ---------------- */
  employeeDashboard(): Promise<EmployeeDashboard>;
  employeeAttendance(month?: string): Promise<AttendanceSummary>;
  /** Punch In — the timestamp is kept, the working timer stays stopped. */
  punchIn(): Promise<PunchInResult>;
  /** Clock In — verifies the location and starts the working timer. */
  clockIn(payload: {
    latitude?: number | null;
    longitude?: number | null;
    accuracy?: number | null;
  }): Promise<ClockInResult>;
  clockOut(): Promise<ClockInResult>;
  startBreak(): Promise<{ break: BreakRecord }>;
  endBreak(): Promise<{ break: BreakRecord }>;
  employeeBreaks(month?: string): Promise<BreakRecord[]>;
  employeeRoster(): Promise<RosterPayload>;
  /** The team roster — the employee's own department, eight days at most. */
  employeeTeamRoster(from: string, to: string): Promise<TeamRosterPayload>;
  employeeTasks(): Promise<Task[]>;
  submitTask(taskId: string, payload: { submissionLink?: string; note?: string; fileName?: string }): Promise<Task>;
  employeeLeaves(): Promise<{
    applications: LeaveApplication[];
    balance: LeaveBalance[];
    taken: LeaveTaken[];
  }>;
  submitLeave(payload: {
    leaveType: string;
    fromDate: string;
    toDate: string;
    reason: string;
    attachmentName?: string | null;
  }): Promise<LeaveApplication>;
  employeeRosterChangeRequests(): Promise<RosterChangeRequest[]>;
  submitRosterChangeRequest(payload: {
    type: 'Off Day Change' | 'Shift Change';
    currentDate: string;
    currentShift: string;
    requestedDate: string;
    requestedShift?: string | null;
    reason: string;
  }): Promise<RosterChangeRequest>;
  employeeOvertime(): Promise<OvertimeRequest[]>;
  requestOvertime(payload: { workDate: string; requestedStart: string; requestedEnd: string; reason: string }): Promise<OvertimeRequest>;
  employeeNotifications(): Promise<Notification[]>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  employeeProfile(): Promise<Employee>;
  submitProfileCorrection(payload: { field: string; currentValue: string; requestedValue: string; reason: string }): Promise<void>;

  /* ---------------- HR ---------------- */
  hrDashboard(): Promise<HrDashboard>;
  hrEmployees(): Promise<Employee[]>;
  updateEmployee(id: string, payload: Partial<Employee>): Promise<Employee>;
  setHrAccess(id: string, payload: { enabled: boolean; until: string | null }): Promise<Employee>;
  /** HR issues a one-time password reset code for an employee. */
  hrResetPassword(employeeId: string, origin?: string): Promise<PasswordResetTicket>;
  hrSignups(): Promise<PendingSignup[]>;
  decideSignup(id: string, payload: { decision: 'approve' | 'decline'; note?: string; salary?: number }): Promise<PendingSignup>;
  hrDepartments(): Promise<Department[]>;
  saveDepartment(payload: { id?: string; name: string; parentId: string | null; displayOrder: number; active: boolean }): Promise<Department>;
  reorderDepartments(idsInOrder: string[]): Promise<Department[]>;
  hrDesignations(): Promise<Designation[]>;
  saveDesignation(payload: { id?: string; name: string; departmentId: string | null; active: boolean }): Promise<Designation>;
  hrRosterVersions(): Promise<RosterSummary[]>;
  hrRosterEntries(versionId: string): Promise<RosterEntry[]>;
  createRoster(payload: { name?: string | null; startDate: string; endDate: string; assignments: Record<string, Record<string, string>> }): Promise<RosterSummary>;
  updateRoster(
    versionId: string,
    assignments: Record<string, Record<string, string>>,
    window?: { startDate: string; endDate: string },
  ): Promise<RosterSummary>;
  /** Any version, published ones included, can be renamed; an empty name clears it. */
  renameRoster(versionId: string, name: string): Promise<RosterSummary>;
  /** A draft roster can be removed; a published one is never deleted. */
  deleteRoster(versionId: string): Promise<{ deleted: boolean }>;
  publishRoster(versionId: string, mode: 'now' | 'schedule', publishAt?: string): Promise<{ version: RosterSummary; notified: string[] }>;
  sendRosterUpdate(versionId: string, employeeId: string): Promise<{ notified: string[] }>;
  rosterConflicts(versionId: string): Promise<StaffingCheckRow[]>;
  rosterChangeLog(): Promise<import('@shared/types').RosterChangeLog[]>;
  hrAttendance(month?: string, from?: string, to?: string): Promise<AttendanceSummary>;
  reviewAttendance(id: string, payload: { action: string; note?: string }): Promise<AttendanceRecord>;
  hrBreaks(month?: string, from?: string, to?: string): Promise<BreakRecord[]>;
  hrLeaves(): Promise<LeaveApplication[]>;
  decideLeave(id: string, payload: { decision: 'approve' | 'decline'; note?: string }): Promise<LeaveApplication>;
  hrOvertime(): Promise<OvertimeRequest[]>;
  decideOvertime(id: string, payload: { decision: 'approve' | 'decline'; approvedStart?: string; approvedEnd?: string; note?: string }): Promise<OvertimeRequest>;
  hrBonus(month: string): Promise<{ employeeId: string; employeeName: string; departmentName: string; lateDays: number; amount: number; tier: string }[]>;
  hrPayroll(month: string): Promise<SalaryRecord[]>;
  publishPayroll(month: string): Promise<{ published: number }>;
  hrTasks(): Promise<Task[]>;
  saveTask(payload: Partial<Task> & { id?: string }): Promise<Task>;
  hrAnnouncements(): Promise<Announcement[]>;
  saveAnnouncement(payload: Partial<Announcement> & { id?: string }): Promise<Announcement>;
  hrSheetsStatus(): Promise<SyncStatus>;
  hrSignupSheetRows(): Promise<SignupSheetRow[]>;
  runSheetsSync(direction: 'PUSH' | 'PULL'): Promise<{ synced: number; log: SyncLogEntry }>;
  hrAuditLogs(): Promise<AuditLog[]>;
  hrSettings(): Promise<CompanySettings>;
  saveSettings(payload: Partial<CompanySettings>): Promise<CompanySettings>;
  hrRosterChangeRequests(): Promise<RosterChangeRequest[]>;
  decideRosterChange(id: string, payload: { decision: 'approve' | 'decline'; updateMode?: 'AUTO' | 'MANUAL'; note?: string }): Promise<RosterChangeRequest>;

  /* ---------------- reporting ---------------- */
  report(kind: 'attendance' | 'leave' | 'payroll' | 'roster' | 'task'): Promise<{ columns: string[]; rows: (string | number | null)[][] }>;
  exportReport(kind: 'attendance' | 'leave' | 'payroll' | 'roster' | 'task'): Promise<string>;
}

export type { DbShape };
