"""BRONNE HRMS — the HR-driven password reset round.

Covers the items in this round:

  1. Employee Management offers a visible "Reset password" action
  2. the reset mail carries the setup link and the 30 minute window
  3. the sign-in page no longer offers a self-service "Set a new password" step
"""

import json
import os
import re
import subprocess
import sys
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

HR = "bronneltd@gmail.com"
EMPLOYEE = "ismailhossainm712@gmail.com"

results: list[tuple[str, bool, str]] = []


def record(label: str, ok: bool, detail: str = "") -> bool:
    results.append((label, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {label}{('  — ' + detail) if detail and not ok else ''}", flush=True)
    return ok


SCRIPT = """
import { resetLink, resetExpiry, RESET_WINDOW_MINUTES } from './password.mjs';
import { resetMailText } from './reset.mjs';
const link = resetLink('https://hrms.example.com/', 'a.b@gmail.com', 'Abc123');
const expiry = resetExpiry(new Date('2026-12-27T10:00:00.000Z'));
console.log('RESULT' + JSON.stringify({
  link,
  expiry,
  window: RESET_WINDOW_MINUTES,
  mail: resetMailText(link, expiry),
}));
"""


def run_bundle_checks() -> None:
    """The real Worker modules are bundled and run, so the mail is proven."""
    scratch = WORKER / ".tmp-resettest"
    scratch.mkdir(exist_ok=True)
    try:
        for source, outfile in (
            ("../shared/password.ts", "password.mjs"),
            ("src/services/password-reset.ts", "reset.mjs"),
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
                record(f"reset: {outfile} bundles", False, bundle.stderr[-200:])
                return
        record("reset: the reset modules bundle", True)

        (scratch / "run.mjs").write_text(SCRIPT)
        result = subprocess.run(["node", "run.mjs"], cwd=scratch, capture_output=True, text=True)
        line = next((l for l in result.stdout.splitlines() if l.startswith("RESULT")), None)
        if not line:
            record("reset: the reset modules run", False, result.stderr[-200:])
            return
        record("reset: the reset modules run", True)

        data = json.loads(line[len("RESULT") :])
        record(
            "reset: the link opens the set-password page",
            "/reset-password?email=" in data["link"] and "code=" in data["link"],
            data["link"],
        )
        record(
            "reset: the window is 30 minutes",
            data["window"] == 30 and data["expiry"].endswith("Z"),
            str(data["expiry"]),
        )
        record(
            "reset: the mail carries the link",
            data["link"] in data["mail"],
            data["mail"][:200],
        )
        record(
            "reset: the mail states the 30 minute window",
            "30 minutes" in data["mail"],
            data["mail"][:200],
        )
    finally:
        subprocess.run(["rm", "-rf", str(scratch)])


def run() -> int:
    Path(OUT).mkdir(parents=True, exist_ok=True)
    run_bundle_checks()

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

        # ---------------- 1: the visible reset action ----------------
        page.goto(f"{BASE}/login", wait_until="networkidle")
        page.wait_for_timeout(700)
        page.fill('input[name="email"]', HR)
        page.fill('input[name="password"]', "Bronne@2026")
        page.click('button[type="submit"]')
        page.wait_for_timeout(2200)

        page.goto(f"{BASE}/hr/employees", wait_until="networkidle")
        page.wait_for_timeout(1600)
        page.get_by_placeholder("Search by name, ID, email or designation").fill(EMPLOYEE)
        page.wait_for_timeout(900)
        record(
            "employees: the row carries a reset control",
            page.locator('button[aria-label^="Reset the password of"]').count() == 1,
        )

        page.locator('button[aria-label^="Edit "]').first.click()
        page.wait_for_timeout(900)
        dialog = page.locator('[role="dialog"]')
        reset_buttons = dialog.locator('button:has-text("Reset password")')
        record(
            "employees: the employee record offers a visible Reset password",
            reset_buttons.count() == 1,
            dialog.inner_text()[:160],
        )
        page.screenshot(path=f"{OUT}/round13-01-employee-record.png")
        reset_buttons.first.click()
        # The reset dialog carries the one-time code and its window, so wait
        # for that text instead of a fixed pause — the live site is slower.
        reset_dialog = page.locator('[role="dialog"]', has_text="30 minutes")
        try:
            reset_dialog.first.wait_for(state="visible", timeout=15000)
        except Exception:
            pass
        record(
            "employees: the reset dialog opens from the employee record",
            reset_dialog.count() >= 1,
            page.inner_text("body")[:160],
        )
        page.locator('[role="dialog"] button:has-text("Cancel")').last.click()
        page.wait_for_timeout(600)

        # ---------------- 2: no self-service set-password step ----------------
        page.goto(f"{BASE}/forgot-password", wait_until="networkidle")
        page.wait_for_timeout(1200)
        body = page.inner_text("body")
        record(
            "forgot: there is no set-a-new-password step",
            page.locator('input[type="password"]').count() == 0
            and page.locator('input[inputmode="numeric"]').count() == 0
            and "Set a new password" not in body,
            body[:200],
        )
        record(
            "forgot: the page points to HR",
            "Contact HR to reset your password." in body,
            body[:200],
        )
        record(
            "forgot: no code is sent from the sign-in page",
            page.locator('button:has-text("Send verification code")').count() == 0,
        )
        page.screenshot(path=f"{OUT}/round13-02-forgot.png", full_page=True)

        # ---------------- 3: a new build takes over at once ----------------
        sw = page.request.get(f"{BASE}/sw.js").text()
        record(
            "update: the service worker takes over at once",
            "skipWaiting" in sw and "clientsClaim" in sw,
            sw[:140],
        )
        index_html = page.request.get(f"{BASE}/").text()
        bundle = next((a for a in re.findall(r"assets/[A-Za-z0-9_.-]+\.js", index_html)), None)
        app_js = page.request.get(f"{BASE}/{bundle}").text() if bundle else ""
        record(
            "update: an open tab reloads when a new build arrives",
            "controllerchange" in app_js,
            bundle or "no bundle found",
        )

        record("no console or page errors", not errors, "; ".join(errors[:3]))
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"{passed}/{len(results)} round-thirteen checks passed", flush=True)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(run())
