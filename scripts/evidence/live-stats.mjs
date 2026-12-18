// Counts what has really happened on a Salda deployment, from its data files.
// Read-only: it opens the JSON files and prints a summary; it changes nothing.
//
//   node scripts/evidence/live-stats.mjs <data dir> [--mode live] > docs/evidence/live-stats.json
//
// It reads every world: the shared files in <data dir> and each guest wallet's
// files under <data dir>/wallets/<wallet>/. Only files for the chosen mode
// (default "live") count, so simulated runs never inflate the numbers.
// Early claims are counted from the action log, which keeps the latest 60
// actions per world, so that figure is a floor.

import fs from "node:fs";
import path from "node:path";

const dir = process.argv[2];
const mode = process.argv.includes("--mode") ? process.argv[process.argv.indexOf("--mode") + 1] : "live";
if (!dir || !fs.existsSync(dir)) {
  console.error("usage: node scripts/evidence/live-stats.mjs <data dir> [--mode live|sim]");
  process.exit(1);
}

/** Every salda-<mode>[-corridor].json file, shared and per guest wallet. */
function dataFiles() {
  const out = [];
  const pick = (d, wallet) => {
    for (const f of fs.readdirSync(d)) {
      if (f === `salda-${mode}.json` || (f.startsWith(`salda-${mode}-`) && f.endsWith(".json"))) {
        out.push({ file: path.join(d, f), wallet, corridor: f === `salda-${mode}.json` ? "eu-ng" : f.slice(`salda-${mode}-`.length, -5) });
      }
    }
  };
  pick(dir, null);
  const wallets = path.join(dir, "wallets");
  if (fs.existsSync(wallets)) {
    for (const w of fs.readdirSync(wallets)) {
      const d = path.join(wallets, w);
      if (fs.statSync(d).isDirectory()) pick(d, w);
    }
  }
  return out;
}

const pct = (xs, p) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};
const summary = (xs) => ({ count: xs.length, medianMs: pct(xs, 50), p90Ms: pct(xs, 90), fastestMs: xs.length ? Math.min(...xs) : null, slowestMs: xs.length ? Math.max(...xs) : null });

const receipts = [];
const stages = [];
const rounds = [];
const requests = [];
const deliveries = [];
const claims = { refused: 0, accepted: 0 };
const walletsWithPayments = new Set();
const corridors = {};

for (const { file, wallet, corridor } of dataFiles()) {
  let db;
  try {
    db = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    continue;
  }
  for (const r of db.receipts ?? []) {
    if (r.mode !== mode) continue;
    receipts.push(r);
    if (wallet) walletsWithPayments.add(wallet);
    corridors[r.corridor ?? corridor] = (corridors[r.corridor ?? corridor] ?? 0) + 1;
  }
  for (const p of db.projects ?? []) for (const m of p.milestones ?? []) stages.push(m);
  for (const h of db.circle?.history ?? []) rounds.push(h);
  for (const q of db.requests ?? []) requests.push(q);
  for (const d of db.deliveries ?? []) deliveries.push(d);
  for (const a of db.actions ?? []) {
    if (a.mode !== mode || !/^Vendor tries to claim early/.test(a.title ?? "")) continue;
    if (/ACCEPTED/.test(a.title)) claims.accepted++;
    else if (/refused/.test(a.title)) claims.refused++;
  }
}

const byKind = (k) => receipts.filter((r) => r.kind === k);
const ms = (rs) => rs.map((r) => r.latencyMs).filter((n) => typeof n === "number" && n > 0);
// Salda's channel (guest wallets) and the sender's own wallet (keys in the browser, over the internet) are timed apart.
const direct = byKind("direct").filter((r) => !r.ownWallet);
const released = byKind("milestone").filter((r) => !r.ownWallet);
const own = receipts.filter((r) => r.ownWallet);
const dates = receipts.map((r) => r.settledAt || r.createdAt).filter(Boolean).sort();

const result = {
  mode,
  readAt: new Date().toISOString(),
  firstPayment: dates[0] ?? null,
  lastPayment: dates.at(-1) ?? null,
  guestWalletsWithPayments: walletsWithPayments.size,
  payments: {
    total: receipts.length,
    fromOwnWallet: own.length,
    byKind: { send: byKind("direct").length, dailyStream: byKind("drip").length, protectedStageReleased: released.length, circle: byKind("circle").length },
    byCorridor: corridors,
    approvedByChecker: byKind("milestone").filter((r) => r.approvedBy).length,
    answeredFamilyRequest: receipts.filter((r) => r.requestId).length,
    networkFeesEur: Math.round(receipts.reduce((s, r) => s + (r.feeEur || 0), 0) * 100) / 100,
  },
  latency: {
    sendOnSaldasChannel: summary(ms(direct)),
    protectedReleaseOnSaldasChannel: summary(ms(released)),
    fromOwnWallet: summary(ms(own)),
    allOnSaldasChannel: summary(ms(receipts.filter((r) => !r.ownWallet))),
  },
  protectedStages: {
    setAside: stages.filter((m) => m.lockedAt || ["LOCKED", "PROOF_SUBMITTED", "RELEASED", "REFUNDED"].includes(m.status)).length,
    keyMadeOnSendersDevice: stages.filter((m) => m.keyHolder === "sender").length,
    released: stages.filter((m) => m.status === "RELEASED").length,
    refunded: stages.filter((m) => m.status === "REFUNDED").length,
    refundedAtDeadline: stages.filter((m) => m.status === "REFUNDED" && m.refundReason === "expired").length,
    cancelledBySender: stages.filter((m) => m.status === "REFUNDED" && m.refundReason === "cancelled").length,
  },
  earlyClaims: { ...claims, note: "From the action log, which keeps each world's latest 60 actions: a floor." },
  circleRounds: { paidOut: rounds.filter((r) => r.outcome === "PAID_OUT").length, refunded: rounds.filter((r) => r.outcome === "REFUNDED").length },
  familyRequests: { made: requests.length, paid: requests.filter((q) => q.status === "PAID").length },
  deliveries: Object.values(
    deliveries.reduce((acc, d) => {
      const k = `${d.provider}|${d.kind}|${d.testMode ? "test" : "live"}`;
      acc[k] ??= { provider: d.provider, kind: d.kind, testMode: !!d.testMode, total: 0, byStatus: {} };
      acc[k].total++;
      acc[k].byStatus[d.status] = (acc[k].byStatus[d.status] ?? 0) + 1;
      return acc;
    }, {})
  ),
  // The latest receipts, for scripts/evidence/verify-receipts.mjs to re-check from the public API.
  sampleReceipts: [...receipts]
    .sort((a, b) => String(b.settledAt).localeCompare(String(a.settledAt)))
    .slice(0, 25)
    .map((r) => ({ id: r.id, kind: r.kind, ownWallet: !!r.ownWallet, paymentHash: r.paymentHash, latencyMs: r.latencyMs, settledAt: r.settledAt })),
};

console.log(JSON.stringify(result, null, 2));
