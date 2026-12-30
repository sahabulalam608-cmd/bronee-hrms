"""BRONNE HRMS — the trimmed password page and the one brand lockup.

Covers the items in this round:

  1. the forgot-password page points to HR and carries no walkthrough
  2. the reset mail carries the whole instruction, in English
  3. the BRONNE mark and its rotating gradient ring read the same on the
     sign-in, sign-up and password pages and in both portal sidebars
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
    scratch = WORKER / ".tmp-round14test"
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
                record(f"mail: {outfile} bundles", False, bundle.stderr[-200:])
                return
        record("mail: the reset modules bundle", True)

        (scratch / "run.mjs").write_text(SCRIPT)
        result = subprocess.run(["node", "run.mjs"], cwd=scratch, capture_output=True, text=True)
        line = next((l for l in result.stdout.splitlines() if l.startswith("RESULT")), None)
        if not line:
            record("mail: the reset modules run", False, result.stderr[-200:])
            return
        record("mail: the reset modules run", True)

        data = json.loads(line[len("RESULT") :])
        mail = data["mail"]
        record("mail: the mail carries the link", data["link"] in mail, mail[:160])
        record("mail: the mail carries the steps", "What to do:" in mail, mail[:160])
        record(
            "mail: the mail says who did what",
            "Employee Management" in mail and "Reset password" in mail,
            mail[:220],
        )
        record("mail: the mail names the one-time link", "one-time" in mail, mail[:220])
        record("mail: the mail states the 30 minute window", "30 minutes" in mail, mail[:220])
        record("mail: the mail says the link works once", "works only once" in mail, mail[:220])
        record(
            "mail: the mail tells HR to be contacted",
            "contact HR" in mail,
            mail[:220],
        )
        record(
            "mail: the mail is written in English",
            re.search(r"[\u0980-\u09FF]", mail) is None,
            mail[:220],
        )
    finally:
        subprocess.run(["rm", "-rf", str(scratch)])


def lockup(page) -> dict:
    """The visible brand lockup and how it moves."""
    return page.evaluate(
        """async () => {
          const seen = (sel) =>
            Array.from(document.querySelectorAll(sel)).find((el) => el.getBoundingClientRect().width > 0);
          const root = seen('.brand-mark');
          const mark = seen('.brand-mark-mark');
          const ring = seen('.brand-mark-ring');
          if (!root || !mark || !ring) return null;
          const snap = () => ({
            mark: getComputedStyle(mark).transform,
            ring: getComputedStyle(ring).transform,
            markAnim: getComputedStyle(mark).animationName,
            ringAnim: getComputedStyle(ring).animationName,
          });
          const first = snap();
          await new Promise((resolve) => setTimeout(resolve, 1200));
          const second = snap();
          const rb = ring.getBoundingClientRect();
          const mb = mark.getBoundingClientRect();
          const rc = getComputedStyle(ring);
          const mc = getComputedStyle(mark);
          return {
            first,
            second,
            mark_count: Array.from(document.querySelectorAll('.brand-mark')).filter(
              (el) => el.getBoundingClientRect().width > 0,
            ).length,
            mark_w: Math.round(mb.width * 100) / 100,
            mark_h: Math.round(mb.height * 100) / 100,
            ring_w: Math.round(rb.width * 100) / 100,
            ring_h: Math.round(rb.height * 100) / 100,
            ring_radius: rc.borderRadius,
            ring_opacity: rc.opacity,
            ring_anim: rc.animationName,
            ring_background: rc.backgroundImage,
            ring_border: rc.borderTopColor,
            mark_anim: mc.animationName,
            mark_radius: mc.borderRadius,
            mark_shadow: mc.boxShadow,
          };
        }"""
    )


def rotated(matrix: str) -> bool:
    """True when the transform carries a rotation."""
    match = re.search(r"matrix\(([^)]+)\)", matrix or "")
    if not match:
        return False
    parts = [float(p) for p in match.group(1).split(",")]
    if len(parts) < 4:
        return False
    return abs(parts[1]) > 0.001 or abs(parts[2]) > 0.001


def check_lockup(page, label: str, expect_mark_px: int | None = None) -> dict | None:
    data = lockup(page)
    if not record(f"{label}: the brand lockup is on the page", data is not None, str(data)):
        return None

    record(f"{label}: one lockup in the viewport", data["mark_count"] == 1, str(data["mark_count"]))
    record(
        f"{label}: the ring frames the mark",
        data["ring_w"] > data["mark_w"] and data["ring_h"] > data["mark_h"],
        str(data),
    )
    record(f"{label}: the ring spins", data["ring_anim"] == "ringSpin", str(data))
    record(f"{label}: the mark floats", data["mark_anim"] == "logoFloat", str(data))
    record(
        f"{label}: the mark never turns",
        not rotated(data["first"]["mark"]) and not rotated(data["second"]["mark"]),
        str(data["first"]),
    )
    record(
        f"{label}: the mark moves up and down",
        data["first"]["mark"] != data["second"]["mark"],
        str(data["first"]["mark"]) + " vs " + str(data["second"]["mark"]),
    )
    record(
        f"{label}: the ring keeps turning",
        data["first"]["ring"] != data["second"]["ring"],
        str(data["first"]["ring"]) + " vs " + str(data["second"]["ring"]),
    )
    record(
        f"{label}: the ring is a semi-transparent gradient",
        0.2 <= float(data["ring_opacity"]) <= 0.6 and "gradient" in data["ring_background"],
        str(data),
    )
    record(
        f"{label}: the mark is not a rounded tile",
        data["mark_radius"] in ("0px", "none") and data["mark_shadow"] in ("none", ""),
        str(data),
    )
    if expect_mark_px:
        record(
            f"{label}: the mark is {expect_mark_px}px square",
            abs(data["mark_w"] - expect_mark_px) < 2 and abs(data["mark_h"] - expect_mark_px) < 2,
            str(data),
        )
    return data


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

        # ---------------- 1: the trimmed password page ----------------
        page.goto(f"{BASE}/forgot-password", wait_until="networkidle")
        page.wait_for_timeout(1000)
        body = page.inner_text("body")
        record(
            "forgot: the page points to HR",
            "Contact HR to reset your password." in body,
            body[:200],
        )
        record(
            "forgot: the walkthrough is gone",
            "What happens" not in body
            and "HR opens Employee Management" not in body
            and "30 minutes" not in body
            and "works only once" not in body,
            body[:260],
        )
        record(
            "forgot: the page asks for nothing",
            page.locator('input[type="email"]').count() == 0
            and page.locator('input[type="password"]').count() == 0
            and page.locator('input[inputmode="numeric"]').count() == 0
            and page.locator('button:has-text("Send")').count() == 0,
            body[:200],
        )
        record("forgot: the page keeps the way back", page.locator('text=Back to sign in').count() == 1)
        page.screenshot(path=f"{OUT}/round14-01-forgot.png", full_page=True)

        # ---------------- 2: the same lockup everywhere ----------------
        page.goto(f"{BASE}/login", wait_until="networkidle")
        page.wait_for_timeout(900)
        check_lockup(page, "login", expect_mark_px=92)
        page.screenshot(path=f"{OUT}/round14-02-login.png", full_page=True)

        page.goto(f"{BASE}/signup", wait_until="networkidle")
        page.wait_for_timeout(900)
        check_lockup(page, "signup")
        page.screenshot(path=f"{OUT}/round14-03-signup.png", full_page=True)

        page.goto(f"{BASE}/forgot-password", wait_until="networkidle")
        page.wait_for_timeout(900)
        check_lockup(page, "forgot")

        # ---------------- 3: the lockup after the sign-in ----------------
        page.goto(f"{BASE}/login", wait_until="networkidle")
        page.wait_for_timeout(700)
        page.fill('input[name="email"]', EMPLOYEE)
        page.fill('input[name="password"]', "Bronne@2026")
        page.click('button[type="submit"]')
        page.wait_for_url("**/employee/**", timeout=15000)
        page.wait_for_timeout(1400)
        check_lockup(page, "employee portal")
        page.screenshot(path=f"{OUT}/round14-04-employee.png", full_page=True)

        page.goto(f"{BASE}/login", wait_until="networkidle")
        page.wait_for_timeout(700)
        page.fill('input[name="email"]', HR)
        page.fill('input[name="password"]', "Bronne@2026")
        page.click('button[type="submit"]')
        page.wait_for_url("**/hr/**", timeout=15000)
        page.wait_for_timeout(1400)
        check_lockup(page, "HR portal")
        page.screenshot(path=f"{OUT}/round14-05-hr.png", full_page=True)

        record("no console or page errors", not errors, "; ".join(errors[:3]))
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"{passed}/{len(results)} round-fourteen checks passed", flush=True)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(run())
