#!/usr/bin/env node
// Proves the three things Salda depends on against live Fiber nodes, without
// the app in the way:
//   1. an instant payment            new_invoice → send_payment
//   2. a hold released               hold invoice → send_payment → settle_invoice
//   3. a hold refunded               hold invoice → send_payment → cancel_invoice
//
// Usage: node scripts/fiber/smoke-test.mjs
// Run this before a demo. If it passes, live mode in the app will work.

import { createHash, randomBytes } from "node:crypto";
import { hex, loadEnv, nodes, rpc, sleep } from "./rpc.mjs";

loadEnv();
const currency = process.env.SALDA_FIBER_CURRENCY || "Fibt";
const amount = hex(10n * 100_000_000n); // 10 CKB
const list = nodes();
const milan = list[0].url;
const lagos = list[list.length - 1].url;

function secret() {
  const bytes = randomBytes(32);
  return {
    preimage: "0x" + bytes.toString("hex"),
    hash: "0x" + createHash("sha256").update(bytes).digest("hex"),
  };
}

async function until(label, fn, timeoutMs = 30_000) {
  const started = Date.now();
  for (;;) {
    const value = await fn();
    if (value) return Date.now() - started;
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting for ${label}`);
    await sleep(50);
  }
}

const paymentStatus = async (hash) => (await rpc(milan, "get_payment", { payment_hash: hash })).status;
const invoiceStatus = async (hash) => (await rpc(lagos, "get_invoice", { payment_hash: hash })).status;
const base = { amount, currency, hash_algorithm: "sha256", expiry: hex(600) };

// 1. Instant payment
{
  const s = secret();
  const inv = await rpc(lagos, "new_invoice", { ...base, description: "salda smoke: instant", payment_preimage: s.preimage });
  await rpc(milan, "send_payment", { invoice: inv.invoice_address });
  const ms = await until("payment success", async () => {
    const status = await paymentStatus(s.hash);
    if (status === "Failed") throw new Error("Instant payment failed");
    return status === "Success";
  });
  console.log(`PASS  instant payment settled in ~${ms} ms`);
}

// 2. Hold, then release
{
  const s = secret();
  const inv = await rpc(lagos, "new_invoice", { ...base, description: "salda smoke: hold+settle", payment_hash: s.hash });
  await rpc(milan, "send_payment", { invoice: inv.invoice_address });
  await until("invoice Received", async () => (await invoiceStatus(s.hash)) === "Received");
  console.log("PASS  hold invoice locked (invoice status: Received)");
  await rpc(lagos, "settle_invoice", { payment_hash: s.hash, payment_preimage: s.preimage });
  const ms = await until("release", async () => (await paymentStatus(s.hash)) === "Success");
  console.log(`PASS  hold released with settle_invoice in ~${ms} ms`);
}

// 3. Hold, then refund
{
  const s = secret();
  const inv = await rpc(lagos, "new_invoice", { ...base, description: "salda smoke: hold+cancel", payment_hash: s.hash });
  await rpc(milan, "send_payment", { invoice: inv.invoice_address });
  await until("invoice Received", async () => (await invoiceStatus(s.hash)) === "Received");
  await rpc(lagos, "cancel_invoice", { payment_hash: s.hash });
  await until("refund", async () => (await paymentStatus(s.hash)) === "Failed");
  console.log("PASS  hold refunded with cancel_invoice (payment status: Failed, funds returned)");
}

console.log("\nAll three flows work on these nodes. Set SALDA_FIBER_MODE=live and start the app.");
