"""BRONNE HRMS — the rename, the shared filters, the history tabs and the team roster.

Covers the items in this round:

  1. the old brand is gone from the source, the demo accounts and the app
  2. the six HR modules share one date filter bar, one employee search and a
     CSV download that matches the filter on screen
  3. Leave and Overtime carry their own History tab
  4. an employee can read their team's roster, seven days at a time
"""

import base64
import hashlib
import json
import os
import re
import subprocess
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _browser import find_chromium  # noqa: E402

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
WORKER = ROOT / "worker"
BASE = os.environ.get("BRONNE_BASE_URL", "http://127.0.0.1:4193")
OUT = str(HERE / "screenshots")
CHROME = find_chromium()

HR = "hr@bronneltd.com"
EMPLOYEE = "ismailhossainm712@gmail.com"
NEW_PASSWORD = "Bronne@2026"
OLD_PASSWORD = "Bronee" + "@2026"

results: list[tuple[str, bool, str]] = []


def record(label: str, ok: bool, detail: str = "") -> bool:
    results.append((label, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {label}{('  — ' + detail) if detail and not ok else ''}", flush=True)
    return ok


# ------------------------------------------------------------------ #
# 1. the source
# ------------------------------------------------------------------ #

OLD_BRAND = ("BRON" + "EE", "Bron" + "ee", "bron" + "ee")
TEXT_SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".json", ".md", ".html", ".css", ".txt", ".toml", ".yml", ".yaml", ".py", ".svg"}
SKIP_DIRS = {"tests", "node_modules", "dist", ".git", "release", ".tmp", ".mavis", ".plugin-cache", ".skills"}


def tracked_files() -> list[Path]:
    out = subprocess.run(
        ["git", "ls-files"], cwd=ROOT, capture_output=True, text=True
    ).stdout.splitlines()
    return [ROOT / line for line in out if line]


def run_source_checks() -> None:
    """The old brand is gone from every source file the app ships."""
    hits: list[str] = []
    for path in tracked_files():
        if any(part in SKIP_DIRS for part in path.relative_to(ROOT).parts):
            continue
        if path.suffix.lower() not in TEXT_SUFFIXES:
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for needle in OLD_BRAND:
            if needle in text:
                hits.append(f"{path.relative_to(ROOT)}: {needle}")
    record("source: the old brand is gone from every shipped file", not hits, "; ".join(hits[:4]))

    names = [str(p.relative_to(ROOT)) for p in tracked_files() if any(n in p.name for n in OLD_BRAND)]
    record("source: no file still carries the old brand in its name", not names, "; ".join(names[:4]))

    for pkg, expected, label in (
        (ROOT / "package.json", "bronne-hrms", "root"),
        (ROOT / "web/package.json", "bronne-hrms-web", "web"),
        (ROOT / "worker/package.json", "bronne-hrms-worker", "worker"),
    ):
        data = json.loads(pkg.read_text())
        record(
            f"package: {label}/package.json is {expected}",
            data.get("name") == expected,
            str(data.get("name")),
        )

    wrangler = (ROOT / "worker/wrangler.toml").read_text()
    record(
        "worker: the Worker and the database carry the new name",
        'name = "bronne-hrms-api"' in wrangler and 'database_name = "bronne-hrms"' in wrangler,
        wrangler[:120],
    )

    spec = ROOT / "docs/superpowers/specs/2026-11-12-bronne-hrms-design.md"
    old_spec = ROOT / "docs/superpowers/specs/2026-11-12-bronee-hrms-design.md"
    record("docs: the design document carries the new name", spec.exists() and not old_spec.exists(), str(spec))

    storage = "".join(
        (ROOT / p).read_text()
        for p in (
            "web/src/lib/api/store.ts",
            "web/src/lib/api/http.ts",
            "web/src/lib/api/local.ts",
        )
    )
    keys = sorted(set(re.findall(r"['\"](bronne\.hrms\.[a-z0-9.]+)['\"]", storage)))
    old_keys = sorted(set(re.findall(r"['\"](bronee\.hrms\.[a-z0-9.]+)['\"]", storage)))
    record(
        "storage: the demo keys carry the new name",
        len(keys) >= 3 and not old_keys,
        f"new={keys} old={old_keys}",
    )


def run_credential_checks() -> None:
    """Every seeded account opens with the new password, and only with it."""
    text = (ROOT / "web/src/data/credentials.ts").read_text()
    rows = re.findall(r"email: '([^']+)', passwordHash: 'pbkdf2\$(\d+)\$([^\$]+)\$([^']+)'", text)
    record("credentials: all sixteen demo accounts are seeded", len(rows) == 16, str(len(rows)))

    def verify(password: str, iters: str, salt: str, expected: str) -> bool:
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), salt.encode("utf-8"), int(iters), 32
        )
        return base64.b64encode(digest).decode() == expected

    good = sum(1 for _, iters, salt, digest in rows if verify(NEW_PASSWORD, iters, salt, digest))
    old = sum(1 for _, iters, salt, digest in rows if verify(OLD_PASSWORD, iters, salt, digest))
    record("credentials: every demo account opens with the new password", good == len(rows) and len(rows) == 16, f"{good}/{len(rows)}")
    record("credentials: the old password opens nothing", old == 0, f"{old} still open")

    stale = [email for email, _, _, _ in rows if "@bronee" in email.lower()]
    record("credentials: no demo address carries the old domain", not stale, "; ".join(stale[:4]))


# ------------------------------------------------------------------ #
# 2. the shared date maths and the CSV writer
# ------------------------------------------------------------------ #

DATES_SCRIPT = r"""
import { startOfWeek, endOfWeek, clampSpan, daysBetweenKeys, addDaysKey } from './dates.mjs';
import { toCsv } from './csv.mjs';
console.log('RESULT' + JSON.stringify({
  startTuesday: startOfWeek('2026-12-29'),
  endTuesday: endOfWeek('2026-12-29'),
  startSaturday: startOfWeek('2026-12-26'),
  clamped: clampSpan('2026-12-01', '2026-12-30', 7),
  kept: clampSpan('2026-12-01', '2026-12-03', 7),
  span: daysBetweenKeys('2026-12-01', '2026-12-07'),
  rolled: addDaysKey('2026-12-31', 1),
  csv: toCsv(['Name', 'Note'], [['Rahim, Jr', 'He said "hi"'], ['A\nB', null]]),
}));
"""


def run_unit_checks() -> None:
    """The real shared modules are bundled and run, so the maths is proven."""
    scratch = WORKER / ".tmp-round15test"
    scratch.mkdir(exist_ok=True)
    try:
        for source, outfile in (
            ("../shared/dates.ts", "dates.mjs"),
            ("../web/src/lib/csv.ts", "csv.mjs"),
        ):
            bundle = subprocess.run(
                [
                    str(WORKER / "node_modules/.bin/esbuild"),
                    source,
                    "--bundle",
                    "--platform=node",
                    "--format=esm",
                    f"--outfile={scratch}/{outfile}",
                ],
                cwd=WORKER,
                capture_output=True,
                text=True,
            )
            if bundle.returncode != 0:
                record(f"unit: {outfile} bundles", False, bundle.stderr[-200:])
                return
        record("unit: the shared date and CSV modules bundle", True)

        (scratch / "run.mjs").write_text(DATES_SCRIPT)
        result = subprocess.run(["node", "run.mjs"], cwd=scratch, capture_output=True, text=True)
        line = next((l for l in result.stdout.splitlines() if l.startswith("RESULT")), None)
        if not line:
            record("unit: the shared modules run", False, result.stderr[-300:])
            return
        data = json.loads(line[len("RESULT") :])

        record(
            "unit: the week starts on Saturday and ends on Friday",
            data["startTuesday"] == "2026-12-26"
            and data["endTuesday"] == "2027-01-01"
            and data["startSaturday"] == "2026-12-26",
            f"{data['startTuesday']} → {data['endTuesday']}",
        )
        record(
            "unit: a long window is cut to seven days",
            data["clamped"] == {"from": "2026-12-01", "to": "2026-12-07"},
            json.dumps(data["clamped"]),
        )
        record(
            "unit: a short window is left alone",
            data["kept"] == {"from": "2026-12-01", "to": "2026-12-03"}
            and data["span"] == 7
            and data["rolled"] == "2027-01-01",
            json.dumps(data["kept"]),
        )
        record(
            "unit: the CSV writer quotes commas, quotes and newlines",
            data["csv"] == 'Name,Note\n"Rahim, Jr","He said ""hi"""\n"A\nB",',
            data["csv"],
        )
    finally:
        subprocess.run(["rm", "-rf", str(scratch)])


# ------------------------------------------------------------------ #
# 3. the browser
# ------------------------------------------------------------------ #

PAGES = [
    ("/hr/attendance", "Attendance register", "attendance", "Search employee, ID, email or designation"),
    ("/hr/attendance-review", "Review queue", "attendance-review", "Search employee, ID, email or designation"),
    ("/hr/breaks", "Break register", "breaks", "Search employee, ID, email or designation"),
    ("/hr/leave", "Leave applications", "leave", "Search employee, ID, email or designation"),
    ("/hr/overtime", "Overtime requests", "overtime", "Search employee or department"),
    ("/hr/roster", "Roster grid", "roster", "Search employee, ID, email or designation"),
]


def sign_in(page, email: str, password: str) -> None:
    page.goto(f"{BASE}/login", wait_until="networkidle")
    page.wait_for_timeout(700)
    page.fill('input[name="email"]', email)
    page.fill('input[name="password"]', password)
    page.click('button[type="submit"]')
    page.wait_for_timeout(2200)


def card_of(page, title: str):
    return page.locator("section.card").filter(
        has=page.get_by_role("heading", name=title, exact=True)
    )


def read_csv(download) -> tuple[str, str, list[str]]:
    target = Path(OUT) / f"round15-{download.suggested_filename}"
    target.parent.mkdir(parents=True, exist_ok=True)
    download.save_as(str(target))
    text = target.read_text(encoding="utf-8-sig")
    lines = text.splitlines()
    return download.suggested_filename, (lines[0] if lines else ""), lines[1:]


def run_browser_checks() -> None:
    with sync_playwright() as p:
        browser = (
            p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
            if CHROME
            else p.chromium.launch(args=["--no-sandbox"])
        )
        errors: list[str] = []
        ctx = browser.new_context(
            ignore_https_errors=True, viewport={"width": 1600, "height": 1000}, accept_downloads=True
        )
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

        # ---------------- the brand on screen ----------------
        page.goto(f"{BASE}/login", wait_until="networkidle")
        page.wait_for_timeout(900)
        body = page.inner_text("body")
        record("login: the new brand is on screen", "BRONNE" in body, body[:160])
        stale = [needle for needle in OLD_BRAND if needle in body]
        record("login: the old brand is nowhere on the sign-in page", not stale, "; ".join(stale))
        record(
            "login: the demo box shows the new accounts and the new password",
            HR in body and EMPLOYEE in body and NEW_PASSWORD in body,
            body[-260:],
        )

        # ---------------- the old password is dead ----------------
        page.fill('input[name="email"]', HR)
        page.fill('input[name="password"]', OLD_PASSWORD)
        page.click('button[type="submit"]')
        page.wait_for_timeout(1800)
        record(
            "login: the old password no longer opens the portal",
            "/login" in page.url and "Could not" not in page.url,
            page.url,
        )
        record(
            "login: the old password is refused with a message",
            page.get_by_text("The email or password you entered is incorrect.").count() >= 1,
            page.inner_text("body")[:200],
        )

        # ---------------- the new password works ----------------
        sign_in(page, HR, NEW_PASSWORD)
        record("login: the new password opens the HR portal", "/hr" in page.url, page.url)

        # ---------------- the six modules ----------------
        for path, card_title, kind, placeholder in PAGES:
            page.goto(f"{BASE}{path}", wait_until="networkidle")
            page.wait_for_timeout(1800)
            label = f"{kind}"

            period = page.locator('select').filter(has_text="Period")
            period_select = page.locator("select").first
            options = period_select.locator("option").all_inner_texts()
            has_week = any(o.startswith("This week") for o in options)
            has_month = any(o.startswith("This month") for o in options)
            has_custom = any("Custom range" in o for o in options)
            record(
                f"{label}: the filter bar offers the week, the month and a custom range",
                has_week and has_month and has_custom,
                "; ".join(options[:4]),
            )

            search = page.get_by_placeholder(placeholder)
            record(f"{label}: the employee search sits in the filter bar", search.count() == 1, str(search.count()))

            button = page.get_by_role("button", name="Download CSV")
            record(f"{label}: a Download CSV button is visible", button.count() == 1, str(button.count()))

            with page.expect_download(timeout=20000) as info:
                button.first.click()
            download = info.value
            name, header, rows = read_csv(download)
            record(
                f"{label}: the file is named after the module and the range",
                name.startswith(f"bronne-{kind}-") and name.endswith(".csv"),
                name,
            )
            record(f"{label}: the file carries a header row", bool(header), header[:120])
            record(f"{label}: the file carries the rows on screen", len(rows) > 0, f"{len(rows)} rows")

            card = card_of(page, card_title)
            shown = card.locator("tbody tr").count()
            if path == "/hr/roster":
                # the grid carries an employee column, the days and a send column
                day_columns = max(card.locator("thead th").count() - 2, 1)
                file_days = sorted({row.split(",")[4] for row in rows if len(row.split(",")) > 4})
                record(
                    f"{label}: the file carries one row per employee per day",
                    len(file_days) == day_columns and len(rows) == shown * day_columns,
                    f"{shown} people x {day_columns} days = {shown * day_columns}, in the file {len(rows)}",
                )
            else:
                record(
                    f"{label}: the file has exactly the rows on screen",
                    shown == len(rows),
                    f"on screen {shown}, in the file {len(rows)}",
                )

            if path == "/hr/attendance":
                # the week, the month and a custom range all move the list
                page.locator("select").first.select_option("week")
                page.wait_for_timeout(1400)
                subtitle = card.locator("p").first.inner_text()
                record(
                    "attendance: choosing this week moves the list",
                    "This week" in subtitle,
                    subtitle[:120],
                )

                page.locator("select").first.select_option("custom")
                page.wait_for_timeout(900)
                dates = page.locator('input[type="date"]')
                record(
                    "attendance: a custom range opens the from and to boxes",
                    dates.count() == 2,
                    str(dates.count()),
                )
                dates.nth(0).fill("2026-12-01")
                dates.nth(1).fill("2026-12-07")
                page.wait_for_timeout(1600)
                with page.expect_download(timeout=20000) as info:
                    page.get_by_role("button", name="Download CSV").first.click()
                name, header, rows = read_csv(info.value)
                record(
                    "attendance: the file name carries the custom range",
                    name == "bronne-attendance-2026-12-01-to-2026-12-07.csv",
                    name,
                )
                dates_in_file = {row.split(",")[6] for row in rows if len(row.split(",")) > 6}
                record(
                    "attendance: every date in the file sits inside the range",
                    all("2026-12-01" <= d <= "2026-12-07" for d in dates_in_file) if dates_in_file else True,
                    "; ".join(sorted(dates_in_file)[:4]),
                )

                # the search narrows the list, and the file follows
                page.locator("select").first.select_option("month")
                page.wait_for_timeout(1400)
                card = card_of(page, "Attendance register")
                first_name = ""
                if card.locator("tbody tr").count():
                    cells = card.locator("tbody tr").first.locator("td")
                    head = cells.first.inner_text().strip()
                    # the first cell is the serial number when numbering is on
                    index = 1 if re.fullmatch(r"\d+\.", head) else 0
                    first_name = cells.nth(index).inner_text().strip()
                needle = first_name.split()[0] if first_name else ""
                if needle:
                    page.get_by_placeholder("Search employee, ID, email or designation").fill(needle)
                    page.wait_for_timeout(1200)
                    narrowed = card.locator("tbody tr").count()
                    record(
                        "attendance: the search narrows the list",
                        narrowed >= 1 and narrowed <= shown,
                        f"{shown} → {narrowed}",
                    )
                    with page.expect_download(timeout=20000) as info:
                        page.get_by_role("button", name="Download CSV").first.click()
                    _, _, rows = read_csv(info.value)
                    record(
                        "attendance: the file carries only the searched employee",
                        all(needle.lower() in row.lower() for row in rows) if rows else True,
                        "; ".join(rows[:2]),
                    )
                    page.get_by_placeholder("Search employee, ID, email or designation").fill("")
                    page.wait_for_timeout(800)

        # ---------------- the HR roster grid ----------------
        page.goto(f"{BASE}/hr/roster", wait_until="networkidle")
        page.wait_for_timeout(2000)
        grid = card_of(page, "Roster grid")
        grid_subtitle = grid.locator("p").first.inner_text()
        record(
            "hr roster: the grid states the dates of the version on screen",
            "–" in grid_subtitle and "day" in grid_subtitle,
            grid_subtitle[:140],
        )
        record(
            "hr roster: the grid carries the whole week of the version",
            grid.locator("thead th").count() >= 8,
            f"{grid.locator('thead th').count()} columns",
        )
        record(
            "hr roster: the Notify employees card is gone — Individual Send stays",
            page.get_by_text("Notify employees").count() == 0
            and grid.locator("thead th").last.inner_text().strip().lower().startswith("individual"),
            grid.locator("thead th").last.inner_text(),
        )

        page.get_by_role("button", name="Create New Roster Draft").first.click()
        page.wait_for_timeout(2200)
        grid = card_of(page, "Roster grid")
        record(
            "hr roster: a draft shows its own days",
            "Draft" in grid.locator("p").first.inner_text()
            and grid.locator("thead th").count() >= 8,
            grid.locator("p").first.inner_text()[:120],
        )
        record(
            "hr roster: a draft offers Edit draft and Delete draft",
            page.get_by_role("button", name="Edit draft").count() == 1
            and page.get_by_role("button", name="Delete draft").count() == 1,
        )
        page.get_by_role("button", name="Edit draft").first.click()
        page.wait_for_timeout(1200)
        record(
            "hr roster: Edit draft opens the roster window with its shifts",
            page.locator('[role="dialog"]').count() >= 1
            and "Edit roster draft" in page.locator('[role="dialog"]').first.inner_text(),
            page.locator('[role="dialog"]').first.inner_text()[:120] if page.locator('[role="dialog"]').count() else "no dialog",
        )
        page.locator('[role="dialog"] button:has-text("Cancel")').first.click()
        page.wait_for_timeout(700)
        page.get_by_role("button", name="Delete draft").first.click()
        page.wait_for_timeout(900)
        page.locator('[role="dialog"]').get_by_role("button", name="Delete draft").click()
        page.wait_for_timeout(2200)
        record(
            "hr roster: the draft is deleted and the published roster is back",
            "Draft" not in card_of(page, "Roster grid").locator("p").first.inner_text(),
            card_of(page, "Roster grid").locator("p").first.inner_text()[:120],
        )

        # ---------------- the attendance pages say which dates they show ----------------
        for path, label in (("/hr/attendance", "attendance"), ("/hr/attendance-review", "attendance review")):
            page.goto(f"{BASE}{path}", wait_until="networkidle")
            page.wait_for_timeout(1600)
            shown = page.locator("h1").first.locator("xpath=following-sibling::p").first.inner_text()
            record(
                f"{label}: the page says which dates are on screen",
                "Showing" in shown and "–" in shown,
                shown[:140],
            )

        # ---------------- the history tabs ----------------
        page.goto(f"{BASE}/hr/leave", wait_until="networkidle")
        page.wait_for_timeout(1800)
        page.get_by_role("button", name=re.compile(r"^History")).first.click()
        page.wait_for_timeout(1200)
        headers = [h.strip().lower() for h in card_of(page, "Leave applications").locator("thead th").all_inner_texts()]
        record(
            "leave: the history shows who, which leave, how many days and the decision",
            all(
                h in headers
                for h in (
                    "employee",
                    "leave type",
                    "leave period",
                    "days",
                    "applied on",
                    "decided on",
                    "decided by",
                )
            ),
            "; ".join(headers),
        )
        page.screenshot(path=f"{OUT}/round15-01-leave-history.png")

        page.goto(f"{BASE}/hr/overtime", wait_until="networkidle")
        page.wait_for_timeout(1800)
        page.get_by_role("button", name=re.compile(r"^History")).first.click()
        page.wait_for_timeout(1200)
        headers = [h.strip().lower() for h in card_of(page, "Overtime requests").locator("thead th").all_inner_texts()]
        record(
            "overtime: the history shows the shift, the window, the hours and the decision",
            all(
                h in headers
                for h in (
                    "employee",
                    "date",
                    "shift",
                    "overtime window",
                    "actual",
                    "applied on",
                    "decided on",
                    "decided by",
                )
            ),
            "; ".join(headers),
        )
        page.screenshot(path=f"{OUT}/round15-02-overtime-history.png")

        # ---------------- the team roster ----------------
        sign_in(page, EMPLOYEE, NEW_PASSWORD)
        record("employee: the new password opens the employee portal", "/employee" in page.url, page.url)
        page.goto(f"{BASE}/employee/roster", wait_until="networkidle")
        page.wait_for_timeout(2200)
        team = card_of(page, "Team roster")
        record("team roster: the team view is on the roster page", team.count() == 1, str(team.count()))
        boxes = team.locator('input[type="date"]')
        record("team roster: a from and a to box are offered", boxes.count() == 2, str(boxes.count()))

        today_key = page.evaluate(
            "() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())"
        )
        ty, tm, td = (int(part) for part in today_key.split("-"))
        today = date(ty, tm, td)
        yesterday = today - timedelta(days=1)
        from_value = boxes.nth(0).input_value()
        to_value = boxes.nth(1).input_value()

        columns = team.locator("thead th").count()
        record(
            "team roster: the team view never covers more than eight days",
            1 < columns <= 9,
            f"{columns - 1} day columns",
        )
        subtitle = team.locator("p").first.inner_text()
        record(
            "team roster: the window reaches from yesterday to six days ahead",
            from_value == yesterday.isoformat() and to_value == (today + timedelta(days=6)).isoformat(),
            f"{from_value} to {to_value}",
        )
        record(
            "roster: the note about the seven day limit is gone",
            "readable seven days at a time" not in page.inner_text("body"),
            page.inner_text("body")[:160],
        )

        # a long window is cut back to eight days by the adapter
        team.locator('input[type="date"]').nth(1).fill((today + timedelta(days=29)).isoformat())
        page.wait_for_timeout(2200)
        headers = team.locator("thead th").all_inner_texts()
        columns = max(len(headers) - 1, 0)
        last_expected = (today + timedelta(days=6)).strftime("%m-%d")
        record(
            "team roster: a thirty day request is cut back to eight days",
            0 < columns <= 8 and last_expected in (headers[-1] if headers else ""),
            f"{columns} day columns, last {headers[-1] if headers else ''} (expected {last_expected})",
        )
        page.screenshot(path=f"{OUT}/round15-03-team-roster.png", full_page=True)

        # ---------------- the own roster ----------------
        own = card_of(page, "Your next 7 days")
        record(
            "roster: the next seven days are shown",
            own.locator("button").count() == 7,
            str(own.locator("button").count()),
        )
        earlier_card = card_of(page, "Earlier days")
        earlier_rows = earlier_card.locator("li").count()
        record(
            "roster: the earlier published days are listed",
            earlier_rows > 0,
            f"{earlier_rows} earlier days",
        )
        earlier_dates = []
        for text in earlier_card.locator("li span").all_inner_texts():
            value = text.strip()
            try:
                earlier_dates.append(datetime.strptime(value, "%d %b %Y").date())
            except ValueError:
                continue
        record(
            "roster: the earlier days are all in the past",
            bool(earlier_dates) and all(day < today for day in earlier_dates),
            "; ".join(day.isoformat() for day in earlier_dates[:3]),
        )
        page.screenshot(path=f"{OUT}/round15-04-own-roster.png", full_page=True)

        record("no console or page errors", not errors, "; ".join(errors[:3]))
        browser.close()


def run() -> int:
    Path(OUT).mkdir(parents=True, exist_ok=True)
    run_source_checks()
    run_credential_checks()
    run_unit_checks()
    run_browser_checks()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"{passed}/{len(results)} round-fifteen checks passed", flush=True)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(run())
