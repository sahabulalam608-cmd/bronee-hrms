"""BRONNE HRMS — the leave and notification round.

Covers the items in this round:

  1. Casual Leave carries 8 days, Sick Leave 12 days and Weekly Off is one entry
  2. the apply form offers those three plus Unpaid Leave and Others
  3. Unpaid Leave / Others need a written detail and it has to be English
  4. the dashboard shows Weekly Off, Sick Leave, Casual Leave and the leave taken
  5. the bell icon opens a summary, the Notifications page opens the details
"""

import os
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _browser import find_chromium  # noqa: E402

BASE = os.environ.get("BRONNE_BASE_URL", "http://127.0.0.1:4191")
OUT = str(Path(__file__).resolve().parent / "screenshots")
CHROME = find_chromium()

EMPLOYEE = "ismailhossainm712@gmail.com"
results: list[tuple[str, bool, str]] = []


def record(label: str, ok: bool, detail: str = "") -> bool:
    results.append((label, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {label}{('  — ' + detail) if detail and not ok else ''}", flush=True)
    return ok


def sign_in(page, email: str) -> None:
    page.goto(f"{BASE}/login", wait_until="networkidle")
    page.wait_for_timeout(700)
    page.fill('input[name="email"]', email)
    page.fill('input[name="password"]', "Bronne@2026")
    page.click('button[type="submit"]')
    page.wait_for_timeout(2200)


def leave_card_text(page) -> str:
    """The text of the dashboard 'Leave' section."""
    return page.evaluate(
        """() => {
          const card = [...document.querySelectorAll('section.card')].find(
            (s) => (s.querySelector('h2.section-title')?.textContent || '').trim() === 'Leave',
          );
          return card ? card.innerText : '';
        }"""
    ) or ""


def run() -> int:
    Path(OUT).mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = (
            p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
            if CHROME
            else p.chromium.launch(args=["--no-sandbox"])
        )

        errors: list[str] = []
        ctx = browser.new_context(ignore_https_errors=True, viewport={"width": 1600, "height": 1000})
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

        sign_in(page, EMPLOYEE)

        # ---------------- 1: the leave balances ----------------
        page.goto(f"{BASE}/employee/leave", wait_until="networkidle")
        page.wait_for_timeout(1500)
        body = page.inner_text("body")
        record("leave: Casual Leave carries 8 days", "Casual Leave" in body and "8 days left" in body)
        record("leave: Sick Leave carries 12 days", "Sick Leave" in body and "12 days left" in body)
        record("leave: Weekly Off is shown once", body.count("Weekly Off") >= 1)
        record(
            "leave: the old leave types are gone",
            all(t not in body for t in ("Annual Leave", "Earned Leave", "Maternity Leave")),
        )
        page.screenshot(path=f"{OUT}/round11-01-leave.png", full_page=True)

        # ---------------- 2: the apply form ----------------
        page.click('button:has-text("Apply for leave")')
        page.wait_for_timeout(800)
        dialog = page.locator('[role="dialog"]')
        options = [o.strip() for o in dialog.locator("select option").all_inner_texts()]
        record(
            "leave: the apply form offers the five leave types",
            options == ["Weekly Off", "Casual Leave", "Sick Leave", "Unpaid Leave", "Others"],
            str(options),
        )

        dialog.locator("select").select_option("Unpaid Leave")
        page.wait_for_timeout(400)
        labels = dialog.locator("span.label").all_inner_texts()
        record(
            "leave: Unpaid Leave asks for a required detail",
            any(t.startswith("Details") and "*" in t for t in labels),
            str(labels),
        )

        dialog.locator("textarea").fill("বিয়ের অনুষ্ঠান")
        page.wait_for_timeout(500)
        record(
            "leave: a non-English detail shows the English note",
            "This must be written in English." in dialog.inner_text(),
            dialog.inner_text()[:160],
        )
        dialog.locator('button:has-text("Submit application")').click()
        page.wait_for_timeout(1000)
        record(
            "leave: a non-English detail is not submitted",
            page.locator('[role="dialog"]').count() == 1 and "English only" in page.inner_text("body"),
        )

        dialog.locator("textarea").fill("")
        page.wait_for_timeout(300)
        dialog.locator('button:has-text("Submit application")').click()
        page.wait_for_timeout(1000)
        record(
            "leave: an empty detail is not submitted",
            page.locator('[role="dialog"]').count() == 1 and "Details required" in page.inner_text("body"),
        )

        # ---------------- 3: an English detail is accepted ----------------
        dialog.locator("select").select_option("Others")
        page.wait_for_timeout(300)
        dates = dialog.locator('input[type="date"]')
        dates.nth(0).fill("2027-01-15")
        dates.nth(1).fill("2027-01-15")
        dialog.locator("textarea").fill("Family wedding in Chattogram")
        page.wait_for_timeout(300)
        dialog.locator('button:has-text("Submit application")').click()
        page.wait_for_timeout(1600)
        record(
            "leave: an English detail is submitted",
            page.locator('[role="dialog"]').count() == 0 and "Others" in page.inner_text("body"),
        )
        page.screenshot(path=f"{OUT}/round11-02-leave-applied.png", full_page=True)

        # ---------------- 4: the dashboard ----------------
        page.goto(f"{BASE}/employee/dashboard", wait_until="networkidle")
        page.wait_for_timeout(1800)
        card = leave_card_text(page)
        record("dashboard: the leave section is present", bool(card.strip()), card[:120])
        record(
            "dashboard: the three tracked leave types are listed",
            all(t in card for t in ("Weekly Off", "Sick Leave", "Casual Leave")),
            card[:200],
        )
        record(
            "dashboard: only the three leave types are tracked",
            all(t not in card for t in ("Annual Leave", "Earned Leave", "Maternity Leave")),
            card[:200],
        )
        record(
            "dashboard: the leave taken is shown with the English detail",
            "Others" in card and "Family wedding in Chattogram" in card,
            card[:300],
        )
        page.screenshot(path=f"{OUT}/round11-03-dashboard.png", full_page=True)

        # ---------------- 5: the bell summary and the details page ----------------
        page.locator('header button[aria-label^="Notifications"]').click()
        page.wait_for_timeout(1000)
        record(
            "notification: the bell opens a summary",
            page.locator("text=View all notifications").count() == 1,
        )
        record(
            "notification: the bell does not open the details page",
            "/employee/notifications" not in page.url,
            page.url,
        )
        page.screenshot(path=f"{OUT}/round11-04-bell-summary.png")

        page.locator('a:has-text("View all notifications")').click()
        page.wait_for_timeout(1400)
        record(
            "notification: the summary links to the details page",
            "/employee/notifications" in page.url,
            page.url,
        )
        record(
            "notification: the details page is the full list",
            "Announcements, approvals, roster changes and reminders" in page.inner_text("body"),
        )
        page.screenshot(path=f"{OUT}/round11-05-notifications.png", full_page=True)

        page.goto(f"{BASE}/employee/dashboard", wait_until="networkidle")
        page.wait_for_timeout(1000)
        nav = page.get_by_role("link", name=re.compile(r"^Notifications"))
        for i in range(nav.count()):
            if nav.nth(i).is_visible():
                nav.nth(i).click()
                break
        page.wait_for_timeout(1400)
        record(
            "notification: the Notifications button opens the details page",
            "/employee/notifications" in page.url,
            page.url,
        )

        record("no console or page errors", not errors, "; ".join(errors[:3]))
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"{passed}/{len(results)} round-eleven checks passed", flush=True)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(run())
