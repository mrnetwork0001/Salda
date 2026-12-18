// Re-checks Salda receipts from the public site, with no keys and nothing to install.
//
//   node scripts/evidence/verify-receipts.mjs                     # the receipts in docs/evidence/live-stats.json
//   node scripts/evidence/verify-receipts.mjs r_abc123 r_def456   # any receipt ids
//   BASE=http://localhost:3000 node scripts/evidence/verify-receipts.mjs ...
//
// For each receipt it fetches /api/receipt/<id> (the same public endpoint the
// receipt page uses) and checks that SHA-256(preimage) equals the payment hash:
// the proof that the payment completed on Fiber. A hold invoice can only be
// settled with that preimage, so a match means the money was released.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.BASE || "https://salda.mrnetwork.tech").replace(/\/$/, "");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");

let wanted = process.argv.slice(2).map((id) => ({ id }));
if (!wanted.length) {
  const file = path.join(root, "docs/evidence/live-stats.json");
  wanted = JSON.parse(fs.readFileSync(file, "utf8")).sampleReceipts;
}

const hex = (s) => String(s ?? "").replace(/^0x/, "").toLowerCase();
let passed = 0;
let failed = 0;

for (const want of wanted) {
  const res = await fetch(`${BASE}/api/receipt/${encodeURIComponent(want.id)}`);
  if (!res.ok) {
    failed++;
    console.log(`FAIL ${want.id}: HTTP ${res.status}`);
    continue;
  }
  const r = await res.json();
  const computed = createHash("sha256").update(Buffer.from(hex(r.preimage), "hex")).digest("hex");
  const ok = hex(r.preimage).length === 64 && computed === hex(r.paymentHash) && (!want.paymentHash || hex(want.paymentHash) === hex(r.paymentHash));
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${r.id}  ${r.mode.toUpperCase()}  ${String(r.kind).padEnd(9)} ${String(r.latencyMs).padStart(5)} ms  sha256(preimage) ${ok ? "=" : "≠"} ${hex(r.paymentHash).slice(0, 16)}…  ${BASE}/r/${r.id}`);
}

console.log(`\n${passed} passed, ${failed} failed (${BASE})`);
process.exit(failed ? 1 : 0);
