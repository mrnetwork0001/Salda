// The two payment primitives everything else is built from:
//   1. an instant payment (ordinary invoice), and
//   2. a hold payment (hold invoice) that is locked now and released or
//      refunded later.

import { createHash, randomBytes } from "crypto";
import { getDb, newId } from "./db";
import type { GetInvoiceResult, NewInvoiceResult, PaymentResult } from "./fiber-rpc";
import { pollUntil, rpc } from "./gateway";
import { eurToUnits, fromHex, getAsset, getCurrency, getEurNgn, getMode, toHex, unitsToEur } from "./money";
import type { Receipt, ReceiptKind } from "./types";

export function newSecret(): { preimage: string; paymentHash: string } {
  const bytes = randomBytes(32);
  return {
    preimage: "0x" + bytes.toString("hex"),
    paymentHash: "0x" + createHash("sha256").update(bytes).digest("hex"),
  };
}

function invoiceBase(amountEur: number, description: string) {
  const asset = getAsset();
  return {
    amount: toHex(eurToUnits(amountEur, asset)),
    currency: getCurrency(),
    description: description.slice(0, 120),
    hash_algorithm: "sha256" as const,
    ...(asset.udtTypeScript ? { udt_type_script: asset.udtTypeScript } : {}),
  };
}

function failure(payment: PaymentResult): Error {
  return new Error(`Payment failed: ${payment.failed_error || "the network could not deliver it"}`);
}

interface ReceiptInput {
  kind: ReceiptKind;
  title: string;
  counterparty: string;
  amountEur: number;
  paymentHash: string;
  preimage: string;
  feeUnits: bigint;
  latencyMs: number;
  startedAt: string;
  dripId?: string;
  projectId?: string;
  circleId?: string;
}

export function addReceipt(input: ReceiptInput): Receipt {
  const asset = getAsset();
  const { feeUnits, startedAt, ...rest } = input;
  const receipt: Receipt = {
    ...rest,
    id: newId("r").slice(2),
    amountNgn: Math.round(input.amountEur * getEurNgn()),
    amountUnits: toHex(eurToUnits(input.amountEur, asset)),
    feeUnits: toHex(feeUnits),
    feeEur: unitsToEur(feeUnits, asset),
    assetSymbol: asset.symbol,
    hashAlgorithm: "sha256",
    latencyMs: Math.max(1, Math.round(input.latencyMs)),
    mode: getMode(),
    createdAt: startedAt,
    settledAt: new Date().toISOString(),
  };
  getDb().receipts.unshift(receipt);
  return receipt;
}

/** Pay an ordinary invoice end to end and return its receipt. */
export async function payInstant(input: {
  kind: ReceiptKind;
  title: string;
  counterparty: string;
  amountEur: number;
  dripId?: string;
}): Promise<Receipt> {
  const startedAt = new Date().toISOString();
  const { preimage, paymentHash } = newSecret();

  const invoice = await rpc<NewInvoiceResult>("lagos", "new_invoice", {
    ...invoiceBase(input.amountEur, `Salda: ${input.title}`),
    expiry: toHex(600),
    payment_preimage: preimage,
  });

  const t0 = performance.now();
  const sent = await rpc<PaymentResult>("milan", "send_payment", { invoice: invoice.invoice_address });
  let final = sent;
  let latencyMs = performance.now() - t0;
  if (sent.status !== "Success" && sent.status !== "Failed") {
    const polled = await pollUntil<PaymentResult>(
      "milan",
      "get_payment",
      { payment_hash: paymentHash },
      (p) => p.status === "Success" || p.status === "Failed",
      "the payment to settle"
    );
    final = polled.result;
    latencyMs += polled.elapsedMs;
  }
  if (final.status !== "Success") throw failure(final);

  return addReceipt({
    ...input,
    paymentHash,
    preimage,
    feeUnits: fromHex(final.fee),
    latencyMs,
    startedAt,
  });
}

export interface Hold {
  paymentHash: string;
  lockedAt: string;
}

/**
 * Lock funds with a hold invoice. The receiver's node accepts the payment but
 * cannot claim it: only this server knows the preimage, and it stays in
 * `db.secrets` until the hold is released.
 */
export async function lockHold(amountEur: number, description: string, windowSec: number): Promise<Hold> {
  const db = getDb();
  const { preimage, paymentHash } = newSecret();
  const sixteenHours = 16 * 3600;
  const fourteenDays = 14 * 24 * 3600;

  const invoice = await rpc<NewInvoiceResult>("lagos", "new_invoice", {
    ...invoiceBase(amountEur, description),
    expiry: toHex(600),
    payment_hash: paymentHash,
    // Fiber only accepts a final expiry between 16 hours and 14 days. Longer
    // windows ask for it explicitly; shorter ones rely on the node default and
    // are enforced by Salda cancelling the invoice at the deadline.
    ...(windowSec >= sixteenHours
      ? { final_expiry_delta: toHex(Math.min(windowSec + 3600, fourteenDays) * 1000) }
      : {}),
  });
  db.secrets[paymentHash] = preimage;

  try {
    const sent = await rpc<PaymentResult>("milan", "send_payment", { invoice: invoice.invoice_address });
    if (sent.status === "Failed") throw failure(sent);
    await pollUntil<GetInvoiceResult>(
      "lagos",
      "get_invoice",
      { payment_hash: paymentHash },
      (i) => i.status === "Received",
      "the funds to lock"
    );
  } catch (err) {
    delete db.secrets[paymentHash];
    await rpc("lagos", "cancel_invoice", { payment_hash: paymentHash }).catch(() => undefined);
    throw err;
  }
  return { paymentHash, lockedAt: new Date().toISOString() };
}

/** Reveal the preimage so the receiver's node can claim the held funds. */
export async function releaseHold(paymentHash: string): Promise<{ preimage: string; feeUnits: bigint; latencyMs: number }> {
  const db = getDb();
  const preimage = db.secrets[paymentHash];
  if (!preimage) throw new Error("This payment has no stored secret, so it cannot be released");

  const t0 = performance.now();
  await rpc("lagos", "settle_invoice", { payment_hash: paymentHash, payment_preimage: preimage });
  const settleMs = performance.now() - t0;
  const { result, elapsedMs } = await pollUntil<PaymentResult>(
    "milan",
    "get_payment",
    { payment_hash: paymentHash },
    (p) => p.status === "Success" || p.status === "Failed",
    "the release to settle"
  );
  const latencyMs = settleMs + elapsedMs;
  if (result.status !== "Success") throw failure(result);
  delete db.secrets[paymentHash];
  return { preimage, feeUnits: fromHex(result.fee), latencyMs };
}

/** Cancel the hold invoice. The locked funds return to the sender. */
export async function refundHold(paymentHash: string): Promise<void> {
  await rpc("lagos", "cancel_invoice", { payment_hash: paymentHash });
  delete getDb().secrets[paymentHash];
}
