/**
 * BRONNE HRMS — the password reset rules shared by the web app and the Worker.
 *
 * A password reset is issued by HR. The employee receives a one-time link by
 * mail and can set a new password with it for 30 minutes — after that the
 * link is dead.
 */

/** How long a reset link stays usable. */
export const RESET_WINDOW_MINUTES = 30;

/** The moment a reset code stops working. */
export function resetExpiry(from: Date = new Date()): string {
  return new Date(from.getTime() + RESET_WINDOW_MINUTES * 60_000).toISOString();
}

/** The link the employee opens to set a new password. */
export function resetLink(origin: string, email: string, code: string): string {
  const base = (origin ?? '').replace(/\/+$/, '');
  return `${base}/reset-password?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`;
}
