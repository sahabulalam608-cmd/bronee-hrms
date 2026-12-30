"""BRONNE HRMS — the task-list and password-reset round.

Covers the items in this round:

  1. the task reference shows a smart label, not the raw Google Sheets URL
  2. the pending-days column is centred
  3. HR issues a one-time password reset code for an employee
  4. the employee sets a new password with that code inside 30 minutes
  5. the old password stops working and the new one signs in
"""

import os
import sys
import urllib.parse
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _browser import find_chromium  # noqa: E402

BASE = os.environ.get("BRONNE_BASE_URL", "http://127.0.0.1:4192")
OUT = str(Path(__file__).resolve().parent / "screenshots")
CHROME = find_chromium()

HR = "bronneltd@gmail.com"
EMPLOYEE = "ismailhossainm712@gmail.com"
OLD_PASSWORD = "Bronne@2026"
NEW_PASSWORD = "Bronne@2027Reset"

results: list[tuple[str, bool, str]] = []


def record(label: str, ok: bool, detail: str = "") -> bool:
    results.append((label, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {label}{('  — ' + detail) if detail and not ok else ''}", flush=True)
    return ok


def sign_in(page, email: str, password: str = OLD_PASSWORD) -> None:
    page.goto(f"{BASE}/login", wait_until="networkidle")
    page.wait_for_timeout(700)
    page.fill('input[name="email"]', email)
    page.fill('input[name="password"]', password)
    page.click('button[type="submit"]')
    page.wait_for_timeout(2200)


def sign_out(page) -> None:
    page.locator('button[aria-label="Account menu"]').click()
    page.wait_for_timeout(500)
    page.locator('button:has-text("Sign out")').click()
    page.wait_for_timeout(1200)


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

        sign_in(page, HR)

        # ---------------- 1: the smart reference link ----------------
        page.goto(f"{BASE}/hr/tasks", wait_until="networkidle")
        page.wait_for_timeout(1600)
        links = page.locator('a[href*="docs.google.com"]')
        record("tasks: the reference link is there", links.count() > 0, str(links.count()))
        if links.count():
            label = links.first.inner_text().strip()
            record(
                "tasks: the reference reads as a short label",
                label.lower() == "task sheet" and "docs.google.com" not in label,
                repr(label),
            )
            record(
                "tasks: the full address stays in the link",
                "docs.google.com" in (links.first.get_attribute("href") or ""),
            )
        body = page.inner_text("body")
        record(
            "tasks: the raw sheet address is not printed",
            "docs.google.com/spreadsheets/d/1BYeXS8TdZ" not in body,
        )
        page.screenshot(path=f"{OUT}/round12-01-tasks.png", full_page=True)

        # ---------------- 2: the pending days column is centred ----------------
        alignment = page.evaluate(
            """() => {
              const table = document.querySelector('table');
              if (!table) return null;
              const headers = [...table.querySelectorAll('thead th')];
              const index = headers.findIndex(
                (th) => (th.textContent || '').trim().toLowerCase() === 'pending days',
              );
              if (index < 0) return null;
              const cells = [...table.querySelectorAll('tbody tr')]
                .map((tr) => tr.children[index])
                .filter(Boolean)
                .slice(0, 6);
              const offsets = cells.map((cell) => {
                const box = cell.getBoundingClientRect();
                const value = cell.querySelector('span') || cell;
                const inner = value.getBoundingClientRect();
                return Math.round(
                  Math.abs((inner.left + inner.right) / 2 - (box.left + box.right) / 2),
                );
              });
              return { header: getComputedStyle(headers[index]).textAlign, offsets };
            }"""
        )
        record("tasks: the pending days column is found", bool(alignment), str(alignment))
        if alignment:
            record(
                "tasks: the pending days header is centred",
                alignment["header"] == "center",
                str(alignment["header"]),
            )
            record(
                "tasks: the pending days values sit in the middle",
                bool(alignment["offsets"]) and all(o <= 3 for o in alignment["offsets"]),
                str(alignment["offsets"]),
            )

        # ---------------- 3: HR issues a reset code ----------------
        page.goto(f"{BASE}/hr/employees", wait_until="networkidle")
        page.wait_for_timeout(1600)
        search = page.get_by_placeholder("Search by name, ID, email or designation")
        search.fill(EMPLOYEE)
        page.wait_for_timeout(900)
        reset_buttons = page.locator('button[aria-label^="Reset the password of"]')
        record(
            "employees: the employee row offers a password reset",
            reset_buttons.count() == 1,
            str(reset_buttons.count()),
        )
        reset_buttons.first.click()
        page.wait_for_timeout(800)
        dialog = page.locator('[role="dialog"]')
        record(
            "employees: the reset dialog explains the 30 minute window",
            "30 minutes" in dialog.inner_text(),
            dialog.inner_text()[:160],
        )
        dialog.locator('button:has-text("Create reset code")').click()
        page.wait_for_timeout(1500)
        dialog = page.locator('[role="dialog"]')
        dialog_text = dialog.inner_text()
        record(
            "employees: the reset code is shown",
            "reset code" in dialog_text.lower() and "30" in dialog_text,
            dialog_text[:200],
        )
        link_value = dialog.locator("input").first.input_value()
        record(
            "employees: a link for the employee is offered",
            "/reset-password?email=" in link_value and "code=" in link_value,
            link_value[:160],
        )
        page.screenshot(path=f"{OUT}/round12-02-reset-dialog.png")
        dialog.locator('button:has-text("Done")').click()
        page.wait_for_timeout(700)

        query = link_value.split("/reset-password?", 1)[1]
        email_param, code_param = query.split("&code=", 1)
        employee_email = urllib.parse.unquote(email_param.replace("email=", ""))

        # ---------------- 4: the employee sets a new password ----------------
        sign_out(page)
        page.goto(f"{BASE}/reset-password?{query}", wait_until="networkidle")
        page.wait_for_timeout(1200)
        record(
            "reset: the page asks for a new password",
            page.locator('input[type="password"]').count() == 2,
        )
        record(
            "reset: the code from the link is filled in",
            page.locator('input').nth(1).input_value() == code_param,
        )
        passwords = page.locator('input[type="password"]')
        passwords.nth(0).fill(NEW_PASSWORD)
        passwords.nth(1).fill(NEW_PASSWORD)
        page.click('button[type="submit"]')
        page.wait_for_timeout(1800)
        record(
            "reset: the new password is accepted",
            "/login" in page.url,
            page.url + " " + page.inner_text("body")[:120],
        )
        page.screenshot(path=f"{OUT}/round12-03-set-password.png", full_page=True)

        # ---------------- 5: the new password signs in, the old one does not ----------------
        sign_in(page, employee_email, OLD_PASSWORD)
        record(
            "reset: the old password no longer works",
            "/employee/dashboard" not in page.url
            and "incorrect" in page.inner_text("body").lower(),
            page.url,
        )
        sign_in(page, employee_email, NEW_PASSWORD)
        record(
            "reset: the employee signs in with the new password",
            "/employee/dashboard" in page.url,
            page.url,
        )

        record("no console or page errors", not errors, "; ".join(errors[:3]))
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"{passed}/{len(results)} round-twelve checks passed", flush=True)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(run())
