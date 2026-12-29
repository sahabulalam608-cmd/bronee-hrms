## 3a. Send the password reset link over Gmail (free)

The **registration** no longer sends a code — the applicant fills in their
details, sets a password, and the registration waits for HR approval. The mail
below is the one an **HR password reset** sends: HR creates a one-time link in
Employee Management, the employee receives it in the inbox and has 30 minutes
to set a new password with it. The mail carries the whole instruction in
English — who reset the password, what to do with the link, and that it works
once — so the *Forgot Password* page itself only has to point to HR.

The code is generated and checked by the Worker itself — Google is never asked
to verify anything. Google is used only to **carry the link in an email**, and
that part is free: the Worker opens an SMTP connection to a plain Gmail mailbox
and sends from it.

**1. Prepare the mailbox**

- Use a real Gmail address (a `@gmail.com` account, or a Google Workspace
  mailbox whose domain already points at Google).
- Turn on **2-Step Verification**: Google Account → Security → 2-Step
  Verification.
- Create an **app password**: Google Account → Security → 2-Step Verification →
  App passwords → *New app password*. It gives a 16-character code. That code
  is the SMTP password — the mailbox password itself will not work.

**2. Tell the Worker about it**

```bash
cd worker
# the mailbox, as plain variables in wrangler.toml
#   SMTP_HOST  = "smtp.gmail.com"
#   SMTP_PORT  = "465"
#   SMTP_USER  = "your.address@gmail.com"
#   SMTP_FROM  = "BRONNE HRMS <your.address@gmail.com>"

npx wrangler secret put SMTP_PASS     # the 16-character app password
```

**3. Deploy**, then open *Employee Management* in the HR portal, press
**Reset password** on a row and check the employee's inbox for the link.

### What to expect

| Question | Answer |
|---|---|
| Does the Worker open the socket itself? | Yes — over `cloudflare:sockets`, port 465 with implicit TLS. Port 25 is blocked by Cloudflare, and so is every Cloudflare-owned address, but `smtp.gmail.com` is neither. |
| Is the code checked by Google? | No. The Worker generates the one-time code, stores a hash in D1, and compares it itself. |
| How many can I send? | A personal Gmail mailbox sends about **500 a day**; a Workspace mailbox **2,000 a day** (3,000 external recipients a day). Gmail may stop the mailbox for up to 24 hours once a limit is passed, and the limit counts recipients, not messages. |
| What is sent out? | The one-time reset link, the moment it expires and the short English instruction that travels with it. No salary, no password. |
| Will it land in spam? | A Gmail sender to a Gmail recipient passes SPF and DMARC, so it normally arrives in the inbox. Sending to another provider's domain can be filtered. |
| Can the From be `hr@bronneltd.com`? | Not through Gmail. A Gmail mailbox may only send as itself, so the message goes out as `BRONNE HRMS <your.address@gmail.com>`. A sending domain of our own would need a free relay (Resend, Brevo) or Cloudflare's own email service, and `bronneltd.com` currently has no DNS records at all. |

### The other two transports

The Worker tries the routes in this order, so nothing breaks when one is off:

1. **SMTP** — used whenever `SMTP_HOST`, `SMTP_USER` and `SMTP_PASS` are set.
2. **Cloudflare Email binding** — the `send_email` binding, used when no SMTP
   password is present. On the Workers **free** plan it only reaches verified
   addresses in the same account; sending to any address needs the **$5/month
   Workers paid plan** (3,000 emails a month included, then $0.35 per 1,000).
3. **Simulated** — with neither configured the message is only logged. The
   registration flow still completes, which is how the demo build works.

---
