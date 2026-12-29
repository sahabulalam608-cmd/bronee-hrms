/**
 * BRONNE HRMS — the mail that carries an HR password reset.
 *
 * The employee gets a one-time link and has to use it inside the reset
 * window; the code never travels on its own. The mail carries the whole
 * instruction in English, so the page itself only has to point to HR.
 */

import { RESET_WINDOW_MINUTES } from '../../../shared/password';

/** The body of the password reset mail. */
export function resetMailText(link: string, expiresAt: string): string {
  return [
    'HR has reset your BRONNE HRMS password.',
    '',
    'Open this link to set a new password:',
    link,
    '',
    'What to do:',
    '1. HR opened Employee Management and pressed "Reset password" on your row.',
    '2. This one-time link was sent to your email address.',
    `3. Open the link and set a new password within ${RESET_WINDOW_MINUTES} minutes.`,
    '',
    `The link works only once and expires ${expiresAt} — ${RESET_WINDOW_MINUTES} minutes from now.`,
    'If you did not ask HR for a password reset, ignore this message and contact HR.',
  ].join('\n');
}
