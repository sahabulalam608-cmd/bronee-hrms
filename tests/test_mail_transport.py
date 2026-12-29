"""BRONNE HRMS — the outbound mail routes of the Worker.

The Worker can send a message three ways, tried in this order:

  1. SMTP — a plain Gmail mailbox (the free route for the signup code)
  2. the Cloudflare `send_email` binding
  3. simulated — the message is only logged

The checks below drive the real service module, so the order and the fallback
are proven rather than assumed.
"""

import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
WORKER = ROOT / "worker"

results: list[tuple[str, bool, str]] = []


def record(label: str, ok: bool, detail: str = "") -> bool:
    results.append((label, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {label}{('  — ' + detail) if detail and not ok else ''}", flush=True)
    return ok


SCRIPT = """
import { sendMail } from './email.mjs';
const mail = { to: 'new.employee@gmail.com', subject: 'code', text: 'Your code is 123456.' };
const out = {};
out.simulated = await sendMail({}, mail);
out.unreachable = await sendMail(
  { SMTP_HOST: '127.0.0.1', SMTP_PORT: 1, SMTP_USER: 'x@gmail.com', SMTP_PASS: 'nope' }, mail);
let used = null;
out.binding = await sendMail({ EMAIL: { send: async (m) => { used = m; } } }, mail);
out.bindingTo = used?.to?.[0] ?? null;
out.bindingSubject = used?.subject ?? null;
console.log('RESULT' + JSON.stringify(out));
"""


def run() -> int:
    scratch = WORKER / ".tmp-mailtest"
    scratch.mkdir(exist_ok=True)
    try:
        bundle = subprocess.run(
            [
                str(WORKER / "node_modules/.bin/esbuild"),
                "src/services/email.ts",
                "--bundle",
                "--platform=node",
                "--format=esm",
                "--external:nodemailer",
                f"--outfile={scratch}/email.mjs",
            ],
            cwd=WORKER,
            capture_output=True,
            text=True,
        )
        if bundle.returncode != 0:
            record("mail: the service module bundles", False, bundle.stderr[-200:])
            return 1
        record("mail: the service module bundles", True)

        (scratch / "run.mjs").write_text(SCRIPT)
        result = subprocess.run(
            ["node", "run.mjs"], cwd=scratch, capture_output=True, text=True
        )
        line = next(
            (l for l in result.stdout.splitlines() if l.startswith("RESULT")), None
        )
        if not line:
            record("mail: the service module runs", False, result.stderr[-200:])
            return 1
        record("mail: the service module runs", True)

        import json

        data = json.loads(line[len("RESULT") :])

        record(
            "mail: with nothing configured the message is simulated",
            data["simulated"] == "Sent",
            str(data["simulated"]),
        )
        record(
            "mail: an unreachable SMTP server fails cleanly instead of throwing",
            data["unreachable"] == "Failed",
            str(data["unreachable"]),
        )
        record(
            "mail: without SMTP the Cloudflare binding is used",
            data["binding"] == "Sent" and data["bindingTo"] == "new.employee@gmail.com",
            str(data),
        )
    finally:
        subprocess.run(["rm", "-rf", str(scratch)])

    passed = sum(1 for _, ok, _ in results if ok)
    print(f"{passed}/{len(results)} mail checks passed", flush=True)
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(run())
