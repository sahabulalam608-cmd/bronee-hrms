# BRONNE HRMS

Employee & Workforce Management Platform for **BRONNE Limited**.
Employee Portal + HR & Management Portal on one secure backend and one database.

---

## What's in the box

| Part | Stack | Location |
|---|---|---|
| Web app (both portals, installable PWA) | React 18 · TypeScript · Vite · Tailwind · Framer Motion · Recharts | `web/` |
| Backend API | Hono · Drizzle ORM · Cloudflare Workers | `worker/` |
| Primary database | Cloudflare D1 (SQLite) | `worker/migrations/` |
| Private file storage | Cloudflare R2 | `worker/src/services/files.ts` |
| Google Sheets integration | Sheets API v4 (service account) | `worker/src/services/sheets.ts` |
| Shared domain logic | Attendance engine, payroll, bonus, RBAC, crypto | `shared/` |

The web app talks to an `ApiClient` interface. Two interchangeable adapters implement it:

- **local** (default) — a complete in-browser implementation backed by `localStorage`,
  seeded with BRONNE's real people and the live Google Sheets rows. Runs with zero
  setup and is what the deployed demo uses.
- **http** — talks to the Cloudflare Worker (`/api/*`) backed by D1.

Switch with one environment variable: `VITE_API_MODE=http` + `VITE_API_BASE_URL=…`.

---

## Quick start

```bash
cd web
npm install
npm run dev          # http://localhost:5173
```

The app opens on the sign-in page. Demo credentials (every seeded account uses the same
password):

| Account | Email | Password | Portal |
|---|---|---|---|
| Super Admin | `bronneltd@gmail.com` | `Bronne@2026` | HR & Management |
| Employee | `ismailhossainm712@gmail.com` | `Bronne@2026` | Employee |

Other real BRONNE accounts in the dataset: `myindemo@gmail.com` (Md. Omar Faruq Myin Bhuiyan),
`sabbir.ahmed@bronneltd.com` (Sabbir Ahmed), `sanjidaaktersampa005@gmail.com`,
`alashif.official@gmail.com`, `rabbihossain255@gmail.com`.

> The demo password is shown on the sign-in page only while `VITE_API_MODE=local`.
> In `http` mode the app never exposes it.

---

## Repository layout

```
bronne-hrms/
├── shared/            constants · types · attendance engine · crypto
├── web/               React PWA
│   ├── public/        BRONNE mark, logo, PWA icons
│   └── src/
│       ├── components/ui/      design system (Button, Card, Table, Modal, Toast…)
│       ├── components/layout/   shell, collapsible sidebar, top bar, bottom nav
│       ├── features/employee/  Employee Portal — 9 modules
│       ├── features/hr/        HR Portal — 20 modules
│       ├── lib/api/            ApiClient contract + local/http adapters
│       └── data/               seeded BRONNE dataset + credentials
├── worker/            Cloudflare Worker
│   ├── src/db/schema.ts        Drizzle schema (D1)
│   ├── src/routes/             auth · employee · hr
│   ├── src/services/           sheets · email · files · audit
│   └── migrations/             generated D1 migrations
├── tests/              Playwright browser tests (routes · flows · attendance edges)
└── docs/              design document, deployment guide, Sheets guide, roadmap
```

---

## Core behaviours implemented

**Attendance.** Server-authoritative. The duty starts with a **Punch In**, which records
the timestamp and keeps the working timer stopped; the **Clock In** that follows
performs the verification and starts the timer. Punch + GPS fix from the client; shift,
working time and late status decided on the server. Pre-clock-in 10–15 minutes early
(punch recorded, timer not started early). Verification window = first **1 minute**
after the scheduled start. Office **public IP** first, **50 m GPS geofence** as
fallback — either one is enough. Verified inside the window → working time counts from
the **scheduled shift start**. Verified later → **Pending Review** (never auto-late).
Verification failed → timer stays stopped until HR reviews. Breaks pause the timer and
are never counted as working.

**Shifts.** Three shifts, no split shift. **Morning** 09:20–18:00 (office),
**Evening** 14:00–21:00 (office), **Late Evening** 18:00–01:00 next day (work from
home, no office verification). Every other day is an off day.

**Payroll.** Basic + allowances + approved overtime + attendance bonus − deductions.
The bonus *amount* is HR-only; employees see their published net payable and their
monthly late-day count.

**Roster.** Versioned. Publishing compares against the previous published roster and
notifies **only** the employees whose shift or off day actually changed. A published
roster is never edited in place — **Edit published roster** copies it into a new
editable version, so the versioning rule and the change history both hold. The grid
follows the version on screen: it shows that version's own days, so who is on duty
and which shift on which date is always visible, and a draft carries **Edit draft**
and **Delete draft** of its own. Per-employee send is available from the **Individual
Send** column of the grid, with a confirmation step. Conflict warnings come from
HR-configured minimum staffing rules — the system never invents a staffing requirement.
Off-day and shift changes can be applied automatically or left as *Manual update
required*.

**Dates on screen.** The Attendance register, the Attendance Review queue and every
other dated list say which dates they are showing — *Showing 01 Dec 2026 – 31 Dec
2026* — so the period is never a guess.

**Shared filters and CSV.** Every HR list that reads dated records wears the same
filter bar: a **Period** picker — *This week* (Saturday to Friday), *This month*, a
named month or a **Custom range** with its own from and to boxes — a **search** over
the employee's name, ID, email or designation, and a **Download CSV** button. The
file holds exactly the rows on screen, in the same order, and its name carries the
range it was taken from.

**History.** Leave and Overtime each carry a **History** tab beside the pending
queues: who asked, which leave or which shift, how many days or hours, when it was
applied for, and when and by whom it was decided. The overtime history reads the
shift from the published roster, so the request is seen against the shift it was
actually worked.

**Team roster.** On the employee's roster page their own schedule is always
there — the next seven days and every earlier published day — and their team's
roster is readable for **eight days at a time**, from yesterday to six days ahead,
cut back by the server when a longer window is asked for.

**Structure.** Department and sub-department management with a protected ordering rule:
HR always sits directly above CEO, and both stay last. Changing that requires the
Super Admin permission. A department with employees or history is deactivated, never
deleted.

**Sheets.** Controlled integration layer, never a primary store. Credential columns
(password, OTP, token, secret) are detected and refused. Sheet-sourced changes are
validated, duplicate-checked and audited before they reach D1.

**Password reset.** An employee who forgets the password asks HR. In Employee
Management, HR presses **Reset password** — the key icon on the row, or the
button inside the employee record — and a **one-time link** is created. The link
is valid for **30 minutes** and works once. The employee receives it **by
mail** and sets a new password with it; the old password stops working the
moment the new one is saved. *Forgot Password* on the sign-in page only points
the employee to HR: every reset runs through HR. The walkthrough — who did
what, the 30-minute window, the one-time rule — travels **with the link inside
the mail, in English**, so the page itself stays a single short line.

**Updates.** The app is an installable PWA, and the service worker takes a new
build over immediately — an open tab reloads itself, so nobody keeps working on
a stale version.

**Task references.** A task reference reads as a short label — *Task sheet*,
*Document*, the file name — instead of printing the raw address across the row.
The full address stays behind the link.

**Leave.** Five types: **Weekly Off** (a single entry), **Casual Leave** (8 days),
**Sick Leave** (12 days), **Unpaid Leave** and **Others**. Unpaid Leave and Others carry
no balance limit — whatever is taken is what shows — and both need a written detail
before the application can be sent; the detail has to be English, and a small note
under the box says so as soon as another script is typed. The employee dashboard shows
Weekly Off, Sick Leave and Casual Leave with their balance, plus every Unpaid / Others
application that was taken or applied for.

**Notifications.** The bell icon opens a short summary of the latest notifications. The
**Notifications** page in the sidebar carries the full list — read/unread, categories
and the per-item actions.

**Registration.** No email code on sign-up: the applicant fills in their details,
sets a password, and the registration waits for HR approval. The mail route now
carries the **HR password reset link** — the Worker generates the one-time code
and checks it itself, and Google is only used to carry the message, which is
free: the Worker speaks SMTP to a plain Gmail mailbox and sends from it. Set
`SMTP_PASS` to a Gmail app password and the route is live; see
`docs/deployment-gmail-otp.md`.

**Isolation.** An employee can never see another employee's private data, attendance
history, salary or task data. Enforced on the server, not just hidden in the UI.

**Branding.** The company is **BRONNE Limited**, and the name is written that way
everywhere: on screen, in the documents, in the package and Worker names, in the
demo accounts (`@bronne`) and in the demo password (`Bronne@2026`). The BRONNE mark —
a transparent PNG, so no white tile sits behind it —
sits inside a hollow rounded-square **gradient ring** wherever it appears: the sign-in
hero, the sign-up and password pages, the employee and HR sidebars and the mobile
drawer. The **glyph never turns** — it floats gently up and down — while **only the
ring spins**. The company name follows the logo, the brand panel carries only the
headline line of each statement (`WORKSPACE · EFFICIENCY · GROWTH`), and exactly one
mark is visible in every viewport.

---

## Verification

The production build was driven by a real Chromium browser through Playwright —
**411 checks, all passing, zero console or page errors**, against both the local
preview server and the deployed site:

| Suite | Checks | Covers |
|---|---|---|
| `tests/test_routes.py` | 39 | Sign-in page, all 20 HR routes, all 9 employee routes, session survival across reloads, sign-out, mobile layout |
| `tests/test_flows.py` | 19 | Punch In, clock-in/out, break, leave application, HR approval, roster publish, payroll publish, CSV export, Sheets pull |
| `tests/test_attendance_edges.py` | 9 | Clock-in inside the verification window starts the timer; a late clock-in is held for HR review and HR clears it |
| `tests/test_signup.py` | 22 | Auth page copy, one logo per viewport, registration numbered from 01, and a registration written to the Employee Signups sheet |
| `tests/test_round8.py` | 36 | The three brand-panel statements, English-only registration fields, the strict `01` mobile rule, the animated step indicator, the HR decision written back to the sheet, the serial numbering and its switch, and the measured text contrast |
| `tests/test_round9.py` | 33 | The brand-panel statements on both auth pages with no bottom badges, the employee portal without a salary screen, a profile picture change that needs no permission, and every notice banner removed from both portals |
| `tests/test_round10.py` | 41 | The rotating-ring login hero and its measured geometry, the transparent mark with no white tile, the rounded-square gradient ring, the single-line brand panel, the field labels without example text, the three-step registration with no email code, the Punch In → Clock In duty order, the three-shift set with no split shift, the icon-only numbering switch inside the list card, and the roster draft, edit-published and individual-send actions |
| `tests/test_round11.py` | 20 | Casual Leave at 8 days and Sick Leave at 12 days with a single Weekly Off entry, the five leave types in the apply form, the required English detail for Unpaid Leave / Others, the dashboard leave rows with the leave that was taken, and the bell summary against the Notifications details page |
| `tests/test_round12.py` | 17 | The task reference reading as a short label instead of a raw sheet address, the pending-days column centred, HR issuing a one-time password reset code, and the employee setting a new password with it inside the 30-minute window |
| `tests/test_round13.py` | 15 | The visible "Reset password" action in Employee Management, the reset mail carrying the one-time setup link and its 30-minute window, the sign-in page without a self-service set-password step, and the service worker taking a new build over at once |
| `tests/test_round14.py` | 66 | The trimmed *Forgot Password* page pointing to HR with no walkthrough, the reset mail carrying the whole English instruction, and the one brand lockup — the mark inside its rotating gradient ring — on the sign-in, sign-up and password pages and in both portal sidebars, with the glyph floating and never turning |
| `tests/test_round15.py` | 93 | The old brand gone from every shipped file, the new demo password opening every account and the old one opening none, the shared week/month/custom filter and the employee search on all six HR modules, every CSV download matching the rows on screen, the Leave and Overtime **History** tabs, and the team roster cut back to eight days |
| `tests/test_mail_transport.py` | 5 | The three outbound mail routes of the Worker — SMTP first, the Cloudflare email binding next, the simulated log last — and a clean failure when the SMTP server cannot be reached |

```bash
npm run build
cd web && npx vite preview --port 4184 --host 127.0.0.1 &
BRONNE_BASE_URL=http://127.0.0.1:4184 python3 tests/run_all.py
```

---

## Documentation

| Guide | Covers |
|---|---|
| [`docs/superpowers/specs/2026-11-12-bronne-hrms-design.md`](docs/superpowers/specs/2026-11-12-bronne-hrms-design.md) | Architecture, decisions, attendance rules, security model |
| [`docs/deployment.md`](docs/deployment.md) | D1, R2, Workers, Pages, Google service account, going live |
| [`docs/google-sheets-setup.md`](docs/google-sheets-setup.md) | Sheet structure, tabs, dropdowns, the `HR_Users` credential issue |
| [`docs/roadmap-status.md`](docs/roadmap-status.md) | Phase-by-phase status against the 21-phase roadmap |

---

## Free-tier posture

GitHub (source) · Cloudflare Pages (frontend) · Workers (API) · D1 (database) · R2
(files) · Google Sheets (integration) · open-source libraries · PWA.

Free-tier limits change over time, so usage is monitored for storage, API requests,
database queries and email volume, and any move to a paid plan needs approval first.
