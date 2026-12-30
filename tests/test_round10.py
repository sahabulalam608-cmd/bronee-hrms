"""BRONNE HRMS — the fourth round of presentation requirements.

Covers the items in this round:

  1. the sign-in card carries the rotating-gradient-ring logo hero
  2. the duty starts with a Punch In and continues with a Clock In
  3. the shift set is Morning / Evening / Late Evening — Split Shift is gone
  4. the serial-numbering switch is icon only and sits inside the list card
  5. the roster offers a new draft, an editable copy of the published roster,
     an individual send column and per-employee updates
"""

import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _browser import find_chromium  # noqa: E402

BASE = os.environ.get("BRONNE_BASE_URL", "http://127.0.0.1:4190")
OUT = str(Path(__file__).resolve().parent / "screenshots")
CHROME = find_chromium()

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

        # ---------------- 1: the sign-in logo hero ----------------
        page.goto(f"{BASE}/login", wait_until="networkidle")
        page.wait_for_timeout(1200)

        hero = page.locator(".login-hero")
        record("login: the logo hero is present", hero.count() == 1)
        ring = page.locator(".login-hero-ring")
        mark = page.locator(".login-hero-mark")
        record("login: the hero draws a ring and a mark", ring.count() == 1 and mark.count() == 1)

        geometry = page.evaluate(
            """() => {
              const r = document.querySelector('.login-hero-ring');
              const m = document.querySelector('.login-hero-mark');
              const w = document.querySelector('.login-hero');
              if (!r || !m || !w) return null;
              const rb = r.getBoundingClientRect();
              const mb = m.getBoundingClientRect();
              const cs = getComputedStyle(r);
              const ms = getComputedStyle(m);
              return {
                ring_w: Math.round(rb.width * 100) / 100,
                ring_h: Math.round(rb.height * 100) / 100,
                mark_w: Math.round(mb.width * 100) / 100,
                mark_h: Math.round(mb.height * 100) / 100,
                ring_opacity: cs.opacity,
                ring_anim: cs.animationName,
                ring_inset: cs.inset,
                ring_radius: cs.borderRadius,
                mark_anim: ms.animationName,
                mark_radius: ms.borderRadius,
                mark_shadow: ms.boxShadow,
              };
            }"""
        )
        record("login: the hero ring is hollow and larger than the mark",
               bool(geometry) and geometry["ring_w"] > geometry["mark_w"],
               str(geometry))
        record("login: the hero mark is 92px square",
               bool(geometry) and abs(geometry["mark_w"] - 92) < 2 and abs(geometry["mark_h"] - 92) < 2,
               str(geometry))
        record("login: the ring spins",
               bool(geometry) and geometry["ring_anim"] == "ringSpin",
               str(geometry))
        record("login: the mark floats",
               bool(geometry) and geometry["mark_anim"] == "logoFloat",
               str(geometry))
        record("login: the ring is semi-transparent",
               bool(geometry) and 0.2 <= float(geometry["ring_opacity"]) <= 0.6,
               str(geometry))
        record("login: the mark is not a rounded tile",
               bool(geometry) and geometry["mark_radius"] in ("0px", "none"),
               str(geometry))

        # The mark is a transparent PNG now, so the white tile is gone and the
        # hero carries nothing but the gradient ring and the glyph.
        alpha = page.evaluate(
            """async () => {
              const img = document.querySelector('.login-hero-mark');
              if (!img) return null;
              const bitmap = await createImageBitmap(img);
              const c = document.createElement('canvas');
              c.width = bitmap.width; c.height = bitmap.height;
              const ctx = c.getContext('2d');
              ctx.drawImage(bitmap, 0, 0);
              const corner = ctx.getImageData(0, 0, 1, 1).data[3];
              const edge = ctx.getImageData(2, Math.floor(bitmap.height / 2), 1, 1).data[3];
              return { corner, edge, w: bitmap.width, h: bitmap.height };
            }"""
        )
        record("login: the logo has a transparent background",
               bool(alpha) and alpha["corner"] == 0 and alpha["edge"] == 0,
               str(alpha))
        record("login: the hero ring frames the glyph as a rounded square",
               bool(geometry) and geometry["ring_radius"].startswith("28px"),
               str(geometry))
        record("login: the mark carries no glow shadow",
               bool(geometry) and geometry["mark_shadow"] in ("none", ""),
               str(geometry))

        record("login: there is no success tick",
               page.locator(".lucide-check, .lucide-check-circle, [data-lucide='check']").count() == 0)
        record("login: there is no success badge",
               page.locator("text=Verified").count() == 0)
        page.screenshot(path=f"{OUT}/round10-01-login.png", full_page=True)

        # the company name follows the logo
        name_box = page.locator("p:visible:has-text('BRONNE LTD')").first
        mark_box = mark.bounding_box()
        name_rect = name_box.bounding_box() if name_box.count() else None
        record("login: the logo comes before the company name",
               bool(mark_box and name_rect and mark_box["y"] < name_rect["y"]),
               str(name_rect))

        # The brand panel keeps only the headline line of each statement.
        panel_lines = page.evaluate(
            """() => {
              const labels = [...document.querySelectorAll('p')]
                .filter((p) => (p.textContent || '').trim() === 'Workspace')
                .map((p) => p.parentElement.children.length);
              return { statements: labels.length, extra: labels.filter((n) => n > 1).length };
            }"""
        )
        record("login: each brand statement is a single line",
               panel_lines["statements"] >= 1 and panel_lines["extra"] == 0,
               str(panel_lines))
        record("login: the second line of the brand statements is gone",
               "Smart workspace" not in page.inner_text("body"))

        # ---------------- 2: Punch In then Clock In ----------------
        sign_in(page, "rafiq.bronne@gmail.com")
        record("employee: the dashboard is reached", "/employee/dashboard" in page.url, page.url)
        punch_count = page.locator('button:has-text("Punch In")').count()
        clock_count = page.locator('button:has-text("Clock In")').count()
        record("employee: the duty starts with a Punch In",
               punch_count == 1 and clock_count == 0,
               f"punch={punch_count} clock={clock_count}")
        page.screenshot(path=f"{OUT}/round10-02-punch.png", full_page=True)

        page.locator('button:has-text("Punch In")').first.click()
        page.wait_for_timeout(1800)
        record("employee: the Clock In appears after the Punch In",
               page.locator('button:has-text("Clock In")').count() == 1
               and page.locator('button:has-text("Punch In")').count() == 0)
        record("employee: the punch is recorded in the recent activity",
               "Last clock in" in page.inner_text("body"))
        page.screenshot(path=f"{OUT}/round10-03-clocked.png", full_page=True)

        # ---------------- 3: the shift set ----------------
        sign_in(page, "bronneltd@gmail.com")
        page.goto(f"{BASE}/hr/roster", wait_until="networkidle")
        page.wait_for_timeout(2200)
        body = page.inner_text("body")
        record("roster: Split Shift is gone", "Split Shift" not in body and "Split" not in body)
        record("roster: Morning is present", "Morning" in body)
        record("roster: Evening is present", "Evening" in body)
        record("roster: Late Evening is present", "Late Evening" in body)

        # ---------------- 4: the serial-numbering switch ----------------
        page.goto(f"{BASE}/hr/employees", wait_until="networkidle")
        page.wait_for_timeout(1600)
        switches = page.locator('button[role="switch"]')
        record("lists: the numbering switch is there", switches.count() >= 1)
        record("lists: the switch is icon only",
               all((switches.nth(i).inner_text() or "").strip() == "" for i in range(switches.count())))
        placement = page.evaluate(
            """() => {
              const sw = document.querySelector('button[role="switch"]');
              if (!sw) return { in_card: false, in_page_header: true };
              const title = document.querySelector('h1.page-title');
              let in_page_header = false;
              if (title) {
                const holder = title.closest('div.mb-5') || title.parentElement;
                in_page_header = holder ? holder.contains(sw) : false;
              }
              return { in_card: !!sw.closest('section.card'), in_page_header };
            }"""
        )
        record("lists: the switch sits in the list card, not the page header",
               placement["in_card"] and not placement["in_page_header"], str(placement))

        # ---------------- 5: the roster actions ----------------
        page.goto(f"{BASE}/hr/roster", wait_until="networkidle")
        page.wait_for_timeout(2200)
        record("roster: 'Create New Roster Draft' is offered",
               page.locator('button:has-text("Create New Roster Draft")').count() == 1)
        record("roster: 'Edit published roster' is offered",
               page.locator('button:has-text("Edit published roster")').count() == 1)
        # The page header opens a brand new roster; the engine header copies the
        # roster on screen into an editable draft. They are separate actions.
        record("roster: the page header offers a new roster",
               page.locator('button:text-is("New roster")').count() == 1,
               str(page.locator('button:text-is("New roster")').count()))
        record("roster: the version pills are shown",
               page.locator("text=ROSTER VERSIONS").count() >= 1)
        record("roster: the grid carries an individual send column",
               page.locator("th:has-text('Individual')").count() == 1
               and page.locator("th:has-text('Send')").count() == 1)
        # The "Notify employees" card is gone: the individual send button now
        # lives in the grid's own Individual Send column.
        record("roster: every employee row has a send button",
               page.locator('button[title^="Send the roster update to"]').count() >= 8,
               str(page.locator('button[title^="Send the roster update to"]').count()))

        # the published roster is editable through a copied draft
        page.locator('button:has-text("Edit published roster")').first.click()
        page.wait_for_timeout(2200)
        body = page.inner_text("body")
        record("roster: editing a published roster opens a new draft",
               "ready to edit" in body or "editable copy" in body, body[:120])
        record("roster: the publish modal has no misleading edit option",
               page.locator("text=Edit and update the published roster").count() == 0)
        page.screenshot(path=f"{OUT}/round10-04-roster.png", full_page=True)

        # ---------------- 6: no example placeholders ----------------
        page.goto(f"{BASE}/signup", wait_until="networkidle")
        page.wait_for_timeout(1200)
        examples = page.evaluate(
            """() => [...document.querySelectorAll('input')]
                .map((i) => i.getAttribute('placeholder') || '')
                .filter((p) => p.startsWith('e.g.') || p.startsWith('you@'))"""
        )
        record("signup: the marked fields carry no example", not examples, str(examples))
        steps = page.locator('ol[aria-label="Registration progress"] li')
        record("signup: the registration has three steps", steps.count() == 3, f"count={steps.count()}")
        record(
            "signup: there is no verification code step",
            page.locator('input[inputmode="numeric"]').count() == 0
            and page.locator('text=Verify code').count() == 0,
        )
        record(
            "signup: the email field is labelled 'Email'",
            page.locator('span.label:has-text("Email")').count() == 1
            and page.locator('span.label:has-text("Official Email")').count() == 0,
            str(page.locator('span.label').all_inner_texts()),
        )
        page.goto(f"{BASE}/login", wait_until="networkidle")
        page.wait_for_timeout(1200)
        login_ph = page.evaluate(
            """() => document.querySelector('input[name="email"]').getAttribute('placeholder')"""
        )
        record("login: the email field carries no example", not login_ph, repr(login_ph))

        record("no console or page errors", not errors, "; ".join(errors[:3]))
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"{passed}/{len(results)} round-ten checks passed", flush=True)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(run())
