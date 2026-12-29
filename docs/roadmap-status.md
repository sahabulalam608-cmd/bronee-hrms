# BRONNE HRMS — roadmap status

Status against the 21-phase development roadmap in the project specification.

Legend: ✅ implemented · 🔶 implemented with a documented limitation · ⬜ not started

---

## Phase · Employee Portal

| # | Phase | Status | Notes |
|---|---|---|---|
| 01 | Complete Employee UI/UX design | ✅ | Design system in `web/src/index.css` + `components/ui/`. Light surface, soft shadows, restrained violet accent from the BRONNE mark, iOS-inspired motion, reduced-motion support, desktop sidebar (collapsible to icons) + mobile bottom nav. |
| 02 | Employee database schema | ✅ | Drizzle schema in `worker/src/db/schema.ts`; 23 tables; migration `worker/migrations/0000_init.sql`. |
| 03 | Employee authentication | ✅ | Login, registration with no email code (details, password, then HR approval), forgot/reset password over a six-digit email code, an HR-initiated password reset — HR creates a one-time link from Employee Management, the employee receives it by mail and can set a new password within 30 minutes, the sign-in page carries no self-service reset step, and the *Forgot Password* page only points to HR while the step-by-step instruction travels with the link in the mail, in English, PBKDF2 hashing, revocable 12-hour sessions, the four login validation messages from §4.3. The code is generated and verified by the Worker itself; the email that carries it goes out over SMTP from a plain Gmail mailbox at no cost (`docs/deployment-gmail-otp.md`), with the Cloudflare email binding and a simulated log as fallbacks. |
| 04 | Department & employee signup | ✅ | Signup uses the exact department order from §4.2; Sales Team requires an active sub-department; duplicate employee ID and email rejected; HR approval queue with optional salary capture on approval. |
| 05 | Attendance & shift engine | ✅ | Three shifts — Morning 09:20–18:00 (office), Evening 14:00–21:00 (office), Late Evening 18:00–01:00 (work from home, no office verification); no split shift. The duty runs **Punch In → Clock In**: the punch records the timestamp and keeps the timer stopped, the clock-in performs the 1-minute verification window (office public IP + 50 m GPS geofence), pre-clock-in, pending-review late handling. |
| 06 | Break management | ✅ | Start/end break, live timer, session count, monthly total, history, automatic close at shift end. |
| 07 | Roster management | ✅ | 7-day overview, team shift view for the same day, unread update counter, roster change requests. The employee's roster page also carries a **team roster** — their own department, readable from yesterday to six days ahead, cut back to eight days by the server — and every earlier published day of their own roster. |
| 08 | Leave management | ✅ | Five leave types — Weekly Off (one entry), Casual Leave (8 days), Sick Leave (12 days), Unpaid Leave and Others. Unpaid Leave and Others have no balance limit and need a written, English-only detail before the application can be sent. The employee dashboard shows Weekly Off, Sick Leave, Casual Leave and every Unpaid / Others application taken or applied for. Application with duplicate and date-range validation, attachment reference, approval/decline notifications. |
| 09 | Overtime management | ✅ | Request → HR sets approved window → timer → actual duration recorded. Only approved overtime reaches payroll. |
| 10 | Employee task management | ✅ | Task list, submission with link/file/note, submission history, reviewer feedback, status flow. |
| 11 | Employee payroll view | 🔶 | The employee payroll screen was withdrawn by request — the employee portal has no **My Salary & Payslips** module, and the payroll sheet is managed in the HR portal only. Payroll data, publishing and the audit trail are unchanged. |
| 12 | Notifications & PWA | ✅ | 16 notification types, read/unread, email status, installable PWA with offline shell. The bell icon opens a summary of the latest notifications; the Notifications page carries the full list. |

## Phase · HR Portal

| # | Phase | Status | Notes |
|---|---|---|---|
| 13 | HR Portal UI/UX | ✅ | Same design system as the Employee Portal with a denser operational layout. |
| 14 | HR database & API integration | ✅ | Hono + Drizzle + D1; the full `/api/hr/*` surface with per-route permission checks. |
| 15 | Department & role management | ✅ | Department tree, sub-departments, protected ordering (HR directly above CEO, both last), deactivate-not-delete policy, role → permission matrix. |
| 16 | HR roster management | ✅ | Create / edit / preview / publish / schedule, change diffing with notification only for changed employees, per-employee send with confirmation from the **Individual Send** column of the grid, staffing conflict warnings, version history. The grid follows the version on screen and shows that version's own days, so every duty and shift is visible at a glance; a draft carries **Edit draft** and **Delete draft**. A published roster is versioned: **Edit published roster** copies it into a new editable version rather than editing it in place, and a published roster is never deleted. |
| 17 | HR task dashboard | ✅ | KPI cards, priority/department/status breakdowns, overdue and pending-age buckets, date filter, CSV/Excel export with clickable reference links. |
| 18 | Announcements & notifications | ✅ | 8 announcement types, audience targeting, schedule, email option, individual employee messaging, history and delivery status. |
| 19 | Google Sheets integration | ✅ | Service-account auth, both spreadsheets, tab registry, validated pull and push, duplicate detection, retry/error log, credential-column refusal. |
| 20 | Security & performance testing | ✅ | See the checklist below. |
| 21 | Final deployment | ✅ | Cloudflare Pages + Workers + D1 + R2 pipeline documented in `docs/deployment.md`; a public demo of the frontend can be deployed to a static host. |

---

## Phase 20 — security and performance checklist

| Item | Status |
|---|---|
| Secure password hashing | ✅ PBKDF2-SHA256, 100 000 iterations, per-user salt |
| Email OTP verification | ✅ Hashed at rest, 10-minute expiry, single use |
| Role-based access control | ✅ Shared permission matrix enforced on every API route |
| Secure session management | ✅ Random tokens in D1, 12-hour expiry, revocable |
| API authorisation | ✅ Portal guard + per-route permission guard |
| Rate limiting | 🔶 Documented as Cloudflare WAF rules in `docs/deployment.md`; not applied in the repository because it lives in the Cloudflare dashboard. |
| Input validation | ✅ Every mutating route validates and returns a field-level error |
| Secure file upload | ✅ Type allow-list, 10 MB cap, private bucket, sanitised keys |
| Private file storage | ✅ R2 private; D1 stores keys and metadata only; no public URLs |
| Audit logs | ✅ Every privileged mutation writes actor, role, action, before/after, note |
| Data backup & recovery | ✅ `wrangler d1 export` documented in the deployment guide |
| Sensitive data protection | ✅ No credential column is ever synced to Sheets |
| Employee data isolation | ✅ Every employee query is filtered by the authenticated employee id |

---

## Known limitations and follow-ups

| Area | Limitation | Suggested next step |
|---|---|---|
| Sheets sync | Requires a Google service account JSON in `GOOGLE_SERVICE_ACCOUNT`. Until that is configured, the Sheets screen reports "not connected" and the sync buttons return a clear error. | Follow `docs/google-sheets-setup.md` |
| R2 signed URLs | The bucket is private; files are delivered through the API. A signed-URL helper is in place but needs the R2 signing key wired in. | Add `r2.dev` signing credentials to the Worker secrets |
| Office IP check | Browser apps cannot read the Wi-Fi SSID, so the office check runs on the office connection's public IP. That IP changes with some ISPs. | HR updates `officePublicIps` under Company Settings when it changes |
| Email delivery | The Worker uses a Cloudflare Email Workers binding. Without it, emails are logged instead of sent. | Bind an Email Routing destination |
| Deployment | The published demo runs the in-browser adapter. | Rebuild with `VITE_API_MODE=http` once the Worker is deployed |
| `HR_Users` sheet | Contains a plaintext password column, which the sync refuses. | Remove the column — see `docs/google-sheets-setup.md` §3 |

---

## Verification

Everything below was executed against the production build (`vite build` output
served by `vite preview`), driven by a real Chromium browser through Playwright.

### Build and type checks

| Check | Command | Result |
|---|---|---|
| Web app typecheck | `cd web && npx tsc --noEmit` | 0 errors |
| Worker typecheck | `cd worker && npx tsc --noEmit` | 0 errors |
| Production build | `cd web && npx vite build` | succeeds, 2 604 modules, PWA service worker generated (22 precached entries) |
| Worker bundle | `cd worker && npx wrangler deploy --dry-run` | bundles, 994 KiB / 205 KiB gzip, no configuration warnings |

### Browser tests — `tests/` (411 checks, all passing)

| Suite | Checks | Covers |
|---|---|---|
| `tests/test_routes.py` | 39 | Sign-in page composition, all 20 HR routes, all 10 employee routes, session survival across a full page reload, sign-out, mobile layout at 390 px. A route only passes when the browser is still on that route **and** the module heading is rendered — a lost session cannot pass as a working page. |
| `tests/test_flows.py` | 19 | Punch In → Clock In → working session, clock-out, break start/resume, leave application, HR approval, roster draft creation and publish, payroll publish, CSV export download, Sheets pull. |
| `tests/test_attendance_edges.py` | 9 | Clock-in inside the 1-minute window starts the timer from the scheduled shift start; clock-in after the window is held as **Pending Review**, the timer stays stopped, clock-out is refused, the record reaches the HR review queue and HR can clear it. The clock is driven with Playwright's clock API, so the result never depends on when the suite runs. |
| `tests/test_signup.py` | 22 | The BRONNE mark appears exactly once per viewport, the sign-in and registration copy, the step indicator numbered from 01, and a full registration travelling from the form into the **Employee Signups** sheet with a zero-prefixed serial and a zero-prefixed mobile number. |
| `tests/test_round8.py` | 36 | The three statements in the brand panel of both auth pages, English-only registration fields, the strict `01` + eleven-digit mobile rule, the step indicator moving to 02, an HR decision and its review note travelling back into the **Employee Signups** sheet, the serial numbering and its switch, and the measured contrast of every text tone. |
| `tests/test_round9.py` | 33 | The brand-panel statements on the sign-in and registration pages with the bottom badge rows gone, the employee portal without a salary screen, a profile picture change that needs no permission, and every notice banner removed from both portals. |
| `tests/test_round10.py` | 41 | The rotating-gradient-ring login hero and its measured geometry (92 px mark, the ring spin, the mark float), the transparent mark with no white tile, the circular ring, the single-line brand panel, the company name under the logo, one logo per viewport, the **Punch In → Clock In** duty order, the three-shift set with no split shift, the icon-only numbering switch inside the list card, and the roster draft, *Edit published roster* and individual-send actions. |
| `tests/test_round11.py` | 20 | Casual Leave at 8 days and Sick Leave at 12 days with a single Weekly Off entry, the five leave types in the apply form, the required English detail for Unpaid Leave and Others, the dashboard leave rows, and the bell summary against the Notifications details page. |
| `tests/test_round12.py` | 17 | The task reference reading as a short label instead of a raw sheet address, the pending-days column centred, HR issuing a one-time password reset code, and the employee setting a new password with it inside the 30-minute window. |
| `tests/test_round13.py` | 15 | The visible **Reset password** action in Employee Management, the reset mail carrying the one-time setup link and its 30-minute window, the sign-in page without a self-service set-password step, and the service worker taking a new build over at once. |
| `tests/test_round14.py` | 66 | The trimmed *Forgot Password* page pointing to HR with no walkthrough, the reset mail carrying the whole English instruction, and the one brand lockup on the sign-in, sign-up and password pages and in both portal sidebars, with the glyph floating and never turning. |
| `tests/test_round15.py` | 93 | The old brand gone from every shipped file, the new demo password opening every account and the old one opening none, the shared week/month/custom filter and the employee search on all six HR modules, every CSV download matching the rows on screen, the Leave and Overtime **History** tabs, and the team roster cut back to eight days. |
| `tests/test_mail_transport.py` | 5 | The three outbound mail routes of the Worker — SMTP first, the Cloudflare email binding next, the simulated log last — and a clean failure when the SMTP server cannot be reached. |

All thirteen suites report **zero console errors and zero page errors**, both against
the local preview server and against the deployed site at
`https://nmrkz4bn2fl7o.space.mcode.io`.

```bash
npm run build
cd web && npx vite preview --port 4184 --host 127.0.0.1 &
BRONNE_BASE_URL=http://127.0.0.1:4184 python3 tests/run_all.py
```

### Sign-in and registration pages

| Requirement | Implementation |
|---|---|
| The BRONNE mark appears once | The brand lockup is hidden below `lg`, where the header already carries the logo; the hero panel no longer repeats the monogram. Exactly one mark is visible in every viewport. The same lockup — the mark inside its rotating gradient ring — is used on the sign-up and password pages and in both portal sidebars, and only the ring spins while the glyph floats up and down. |
| Sign-in subtext | "Use your registered email address and password." |
| Sign-in email label | "Email" — the "Official Email" wording was removed from the sign-in form. |
| Sign-in headline | "Empowering our team to connect, collaborate, and deliver excellence." with the subtext "Welcome back to BRONNE Limited Workspace." The previous hero headline and paragraph were removed. |
| Registration headline | "We Connect. We Deliver. Every Single Day." with the subtext "Complete your registration to begin your journey with BRONNE and access your personalized employee workspace once approved." |
| Registration numbering | The step indicator is numbered from 01 — Your details, Verify email, Password, Done. |
| Registration lands in Google Sheets | Every completed registration is written to the new **Employee Signups** tab of the Main HRMS spreadsheet, and is listed on the HR Sheets screen. The tab never receives a password, OTP or token. |
| Numbers start with 0 | The sheet serial is zero-prefixed (`001`, `002`, …) and the mobile number is normalised to the local Bangladesh format — eleven digits beginning with 0, for example `01711223344`. Users may type `+8801711000016`, `8801711000016` or `1711000016`; the platform converts it before it is stored or written. |

### Third round — the four presentation requirements

| Requirement | Implementation |
|---|---|
| Sign-in brand panel | The three statements are now `WORKSPACE / Smart workspace`, `EFFICIENCY / Efficiency` and `GROWTH / Growth`, in the same label-above-value form the panel already used. The `VERIFICATION / PAYROLL / ACCESS` block and the bottom badge row are gone. |
| Registration brand panel | The three statements are now `CONNECT / Connect`, `COLLABORATE / Collaborate` and `DELIVER / Deliver`, in the same form. The bottom badge row is gone. |
| No employee salary screen | **My Salary & Payslips** was removed from the employee navigation, its route, its page and the API contract on both the local adapter and the Worker. The HR payroll sheet, publishing and the audit trail are untouched, and no employee can reach a salary record. |
| No profile picture permission | **Profile Photo** was removed from the profile correction request, so a picture change no longer needs any permission. The remaining fields are mobile number, email, designation and reporting manager, and every one of them still goes through HR. |
| No notice banners | The roster-unread banner, the roster counter badge and the other informational banners were removed from both portals — attendance, dashboard, overtime, profile, leave, tasks, bonus, departments, HR overtime, attendance review, payroll, sheets and settings. The error alerts stay, because they report a real failure. |

### Second round — the eight presentation and behaviour requirements

| Requirement | Implementation |
|---|---|
| Bottom badges on the sign-in page | `SMART WORKSPACE · EFFICIENCY · GROWTH` now sit in the brand panel as `WORKSPACE / Smart workspace`, `EFFICIENCY / Efficiency` and `GROWTH / Growth`. The bottom badge row was removed. |
| Bottom badges on the registration page | `CONNECT · COLLABORATE · DELIVER` now sit in the brand panel as `CONNECT / Connect`, `COLLABORATE / Collaborate` and `DELIVER / Deliver`. The bottom badge row was removed. |
| English-only registration fields | `shared/text.ts` strips every character outside the Latin script as it is typed, in the name, employee ID, designation, email and reporting-manager fields. The worker and the local adapter refuse a payload that still carries another script, so the rule also holds for a direct API call. No warning is shown on screen. |
| Strict mobile entry | `shared/mobile.ts` → `formatBdMobileInput` only accepts a number that begins with `01` and is exactly eleven digits; anything else is not taken. The backend re-checks the rule before the OTP is sent and before the registration is stored. |
| Animated step indicator | The step marker slides between 01, 02, 03 and 04 on a spring, the connector fills as the registration advances, the number itself swaps with a short fade, and the step body slides in and out. |
| Decision tracked in the sheet | An approval or a decline writes `Status`, `Review Note`, `Decided At` and `Decided By` back onto the same row of the **Employee Signups** tab, and the HR Sheets screen shows the note and the reviewer. |
| Serial numbering with a switch | Every table carries an **S/N** column numbered `1. 2. 3.` and the lists outside the tables are numbered with a CSS counter. The **S/N** switch in the page header turns the numbering off and on for the whole site, and the choice is remembered. |
| Higher text contrast | `--ink-soft`, `--ink-muted` and `--ink-faint` were darkened to 14.6:1, 7.6:1 and 5.4:1 against white; the semantic `ok`, `warn` and `bad` tones were darkened as well, and the borders were given a little more definition. The measured ratios are asserted by the test suite. |

### The shared filter, the history tabs and the team roster

| Requirement | Implementation |
|---|---|
| One filter bar for the six dated HR lists | Roster Management, Attendance Management, Attendance Review & Late Login, Break Records, Leave Management and Overtime Management all wear the same bar: **Period** — this week (Saturday to Friday), this month, a named month, or a custom from–to span — a search over the employee's name, ID, email or designation, and **Download CSV**. The file carries exactly the rows on screen and is named after the range it was taken from. |
| Leave history | A **History** tab beside the pending queues: who applied, which leave, how many days, the period, when it was applied for, and when and by whom it was decided. |
| Overtime history | The same **History** tab, with the shift read from the published roster, the overtime window and hours, the approved and the actual hours, and the applied and decided dates. |
| Team roster for eight days | On the employee's roster page their own roster shows the next seven days and every earlier published day, and their team's roster is readable from yesterday to six days ahead — the server cuts any longer request back to eight days. Every published roster version now carries an entry for each of its days, so a week is never half empty. |
| The new name everywhere | The company is written **BRONNE Limited** on screen, in the documents, in the package and Worker names, in the demo accounts (`@bronne`) and in the demo password (`Bronne@2026`). The old password no longer opens anything. |

### Defects found and fixed during verification

| Defect | Root cause | Fix |
|---|---|---|
| A page reload ended the session and reverted every record | The local adapter mutated the in-memory dataset but never wrote it to `localStorage`, so a reload re-read the seeded copy | Every mutating `ApiClient` call now persists the dataset (`web/src/lib/api/local.ts`); password resets are persisted too |
| Signup could be submitted without verifying the OTP | The OTP entry was never marked as verified | OTP entries carry a `verified` flag; signup and password reset both require a verified code |
| The HR dashboard donut was clipped | The chart library reserved space for its own legend and overflowed the plot area | Legend moved outside the chart surface (`ChartLegend` in the design system) |
| The account menu had no accessible name | The trigger button had no `aria-label` | `aria-label="Account menu"` + `aria-expanded` on the trigger |
| Toasts were not announced | No live region on the toast element | `role="status"` + `aria-live="polite"` on every toast |
| Worker config carried an invalid field | `send_email` does not accept `destination_email` in Wrangler 3 | Binding reduced to the supported fields; the sending address comes from the Email Routing rule |
