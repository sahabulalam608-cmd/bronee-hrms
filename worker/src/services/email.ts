/**
 * BRONNE HRMS — outbound email.
 *
 * Three transports, tried in this order:
 *
 *   1. **SMTP** — a plain Gmail (or Google Workspace) mailbox reached over
 *      SMTP with an app password. This is the free route: the code is sent
 *      from a real Gmail address, so it needs no paid service and no domain
 *      of our own. The Worker opens the socket itself, so the SMTP host must
 *      not sit on port 25 and must not be a Cloudflare-owned address.
 *   2. **Cloudflare Email binding** — the `send_email` binding, used when no
 *      SMTP credentials are configured.
 *   3. **Simulated** — local development and tests. The message is logged
 *      and the flow carries on, so a missing mailbox never breaks a demo.
 *
 * Email templates carry no salary amounts — only HR may see those.
 */

import type { Env } from '../env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Sends through a plain SMTP server (Gmail, Workspace, or any relay). */
async function sendViaSmtp(env: Env, mail: Mail): Promise<'Sent' | 'Not Sent' | 'Failed'> {
  const host = env.SMTP_HOST;
  const user = env.SMTP_USER;
  const pass = env.SMTP_PASS;
  if (!host || !user || !pass) return 'Not Sent';

  const port = Number(env.SMTP_PORT ?? 465);
  try {
    // Loaded on demand so a deployment without SMTP never carries the client.
    const loaded = (await import('nodemailer')) as unknown as {
      default?: typeof import('nodemailer');
    };
    const nodemailer = loaded.default ?? (loaded as unknown as typeof import('nodemailer'));

    const transport = nodemailer.createTransport({
      host,
      port,
      // 465 is implicit TLS, 587 starts in the clear and upgrades with STARTTLS.
      secure: port === 465,
      auth: { user, pass },
      tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true },
    });

    await transport.sendMail({
      from: env.SMTP_FROM ?? user,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    return 'Sent';
  } catch (error) {
    console.error('[mail:smtp-failed]', mail.subject, '→', mail.to, error);
    return 'Failed';
  }
}

export async function sendMail(env: Env, mail: Mail): Promise<'Sent' | 'Not Sent' | 'Failed'> {
  // 1. SMTP first — this is the configured route for the verification code.
  const smtp = await sendViaSmtp(env, mail);
  if (smtp !== 'Not Sent') return smtp;

  // 2. The Cloudflare Email binding.
  if (!env.EMAIL) {
    // 3. Simulated: local development and tests.
    console.log('[mail:simulated]', mail.subject, '→', mail.to);
    return 'Sent';
  }
  try {
    await env.EMAIL.send({
      from: env.SMTP_FROM ?? 'BRONNE HRMS <hr@bronneltd.com>',
      to: [mail.to],
      subject: mail.subject,
      html: mail.html ?? `<p style="font-family:system-ui,sans-serif">${mail.text.replace(/\n/g, '<br>')}</p>`,
    });
    return 'Sent';
  } catch (error) {
    console.error('[mail:failed]', error);
    return 'Failed';
  }
}

export function leaveTemplate(employeeName: string, status: string, from: string, to: string, reason?: string) {
  const subject =
    status === 'Approved' ? 'Your leave application has been approved' : 'Your leave application was declined';
  const body =
    status === 'Approved'
      ? `Dear ${employeeName},\n\nYour leave request from ${from} to ${to} has been approved by HR.\n\nBRONNE HRMS`
      : `Dear ${employeeName},\n\nYour leave request from ${from} to ${to} was declined by HR.${
          reason ? `\n\nReason: ${reason}` : ''
        }\n\nBRONNE HRMS`;
  return { subject, body };
}
