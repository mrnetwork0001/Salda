// The two payment primitives everything else is built from:
//   1. an instant payment (ordinary invoice), and
//   2. a hold payment (hold invoice) that is locked now and released or
//      refunded later.

import { createHash, randomBytes } from "crypto";
import { findWorld, getDb, newId, type Db } from "./db";
import type { GetInvoiceResult, NewInvoiceResult, PaymentResult } from "./fiber-rpc";
import { pollUntil, readBalance, rpc } from "./gateway";
import {
  eurToUnits,
  fromHex,
  getAsset,
  getCurrency,
  getMode,
  recipientPerEur,
  toHex,
  unitsToEur,
  worldMoney,
} from "./money";
import type { NodeKey, Receipt, ReceiptKind } from "./types";
import { assertWalletCovers } from "./wallets";
import { currentCorridor } from "./world";

export function newSecret(): { preimage: string; paymentHash: string } {
  const bytes = randomBytes(32);
  return {
    preimage: "0x" + bytes.toString("hex"),
    paymentHash: "0x" + createHash("sha256").update(bytes).digest("hex"),
  };
}

const HEX32 = /^0x[0-9a-f]{64}$/;

/** Normalise a 0x-prefixed 32-byte hex value, or return null when it is malformed. */
export function normalizeHex32(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return HEX32.test(v) ? v : null;
}

/** The payment hash of a preimage: sha256 over its raw 32 bytes, as fnn computes it. */
export function hashOfPreimage(preimage: string): string {
  return "0x" + createHash("sha256").update(Buffer.from(preimage.slice(2), "hex")).digest("hex");
}

/**
 * Whether any hold, receipt, request or invoice Salda knows about, in any
 * corridor, uses or ever used this payment hash. `usedHashes` remembers the
 * locks a stage has since moved on from (refunded, then set aside again), so an
 * old checker link can never be brought back to life by re-sending its hash.
 */
export function hashInUse(paymentHash: string): boolean {
  const uses = (db: Db) =>
    paymentHash in db.secrets ||
    (db.usedHashes ?? []).includes(paymentHash) ||
    db.projects.some((p) => p.milestones.some((m) => m.paymentHash === paymentHash)) ||
    db.circle.locks.some((l) => l.paymentHash === paymentHash) ||
    db.receipts.some((r) => r.paymentHash === paymentHash) ||
    (db.requests ?? []).some((r) => r.paymentHash === paymentHash) ||
    !!db.sim?.invoices[paymentHash];
  return findWorld(uses) !== null;
}

/** Remember a sender-made payment hash for good (see hashInUse). */
export function rememberHash(paymentHash: string): void {
  const db = getDb();
  db.usedHashes = [paymentHash, ...(db.usedHashes ?? []).filter((h) => h !== paymentHash)].slice(0, 5000);
}

/**
 * Refuse in plain words, before any invoice is made, when the sender's node
 * cannot cover an amount. The node's own wording stays in the Inspector.
 */
export async function assertAvailable(amountEur: number, opts: { chargeWallet?: boolean } = {}): Promise<void> {
  // The guest wallet first: its refusal names the visitor's own balance.
  if (opts.chargeWallet !== false) assertWalletCovers(amountEur);
  let availableEur: number;
  try {
    const snap = await readBalance({ silent: true });
    availableEur = unitsToEur(fromHex(snap.available), getAsset());
  } catch {
    return; // Node unreachable: let the payment call report it.
  }
  if (amountEur > availableEur + 1e-9) {
    const m = worldMoney();
    throw new Error(
      `Not enough money available. You have ${m.s(Math.max(0, availableEur))} to send right now, so nothing was sent.`
    );
  }
}

export function invoiceBase(amountEur: number, description: string) {
  const asset = getAsset();
  return {
    amount: toHex(eurToUnits(amountEur, asset)),
    currency: getCurrency(),
    description: description.slice(0, 120),
    hash_algorithm: "sha256" as const,
    ...(asset.udtTypeScript ? { udt_type_script: asset.udtTypeScript } : {}),
  };
}

/** A failed payment in plain words. The node's exact reply stays in the Inspector's log. */
export function paymentFailure(payment: Pick<PaymentResult, "failed_error">): Error {
  const raw = payment.failed_error || "";
  if (/insufficient balance|not enough|balance/i.test(raw)) {
    return new Error("Not enough money available to send this right now, so nothing was sent.");
  }
  return new Error("The payment could not be delivered, so nothing was sent. The Inspector shows the network's reply.");
}
const failure = paymentFailure;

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
  fromYou?: boolean;
  ownWallet?: boolean;
}

export function addReceipt(input: ReceiptInput): Receipt {
  const asset = getAsset();
  const { feeUnits, startedAt, ...rest } = input;
  const receipt: Receipt = {
    ...rest,
    id: newId("r").slice(2),
    // In the recipient's currency of this corridor (naira or rupiah), at the indicative rate.
    amountNgn: Math.round(input.amountEur * recipientPerEur()),
    amountUnits: toHex(eurToUnits(input.amountEur, asset)),
    feeUnits: toHex(feeUnits),
    feeEur: unitsToEur(feeUnits, asset),
    assetSymbol: asset.symbol,
    corridor: currentCorridor(),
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
  await assertAvailable(input.amountEur);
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
 * cannot claim it without the preimage.
 *
 * Who holds the preimage depends on the caller:
 *  - With `senderPaymentHash`, the sender's device made the preimage and Salda
 *    only ever sees its hash. Nothing is stored here, so Salda cannot release
 *    the funds on its own; it can still refund them by cancelling the invoice.
 *  - Without it (savings circle), this server makes the preimage and keeps it
 *    in `db.secrets` until the hold is released.
 */
export async function lockHold(
  amountEur: number,
  description: string,
  windowSec: number,
  senderPaymentHash?: string,
  opts: { chargeWallet?: boolean; receiver?: NodeKey } = {}
): Promise<Hold> {
  const receiver = opts.receiver ?? "lagos";
  const db = getDb();
  let paymentHash: string;
  let preimage: string | undefined;
  if (senderPaymentHash !== undefined) {
    const hash = normalizeHex32(senderPaymentHash);
    if (!hash) throw new Error("The release key fingerprint is not valid. Reload the page and try again.");
    if (hashInUse(hash)) throw new Error("This release key was already used. Reload the page and try again.");
    paymentHash = hash;
  } else {
    ({ preimage, paymentHash } = newSecret());
  }
  await assertAvailable(amountEur, opts);
  const sixteenHours = 16 * 3600;
  const fourteenDays = 14 * 24 * 3600;

  const invoice = await rpc<NewInvoiceResult>(receiver, "new_invoice", {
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
  if (preimage) db.secrets[paymentHash] = preimage;
  else rememberHash(paymentHash);

  try {
    const sent = await rpc<PaymentResult>("milan", "send_payment", { invoice: invoice.invoice_address });
    if (sent.status === "Failed") throw failure(sent);
    await pollUntil<GetInvoiceResult>(
      receiver,
      "get_invoice",
      { payment_hash: paymentHash },
      (i) => i.status === "Received",
      "the funds to lock"
    );
  } catch (err) {
    delete db.secrets[paymentHash];
    await rpc(receiver, "cancel_invoice", { payment_hash: paymentHash }).catch(() => undefined);
    throw err;
  }
  return { paymentHash, lockedAt: new Date().toISOString() };
}

/**
 * Reveal the preimage so the receiver's node can claim the held funds.
 *
 * Pass `providedPreimage` when the sender's device holds the key; it is checked
 * against the payment hash before anything is sent to a node. Without it, the
 * preimage Salda stored at lock time is used (savings circle).
 */
export async function releaseHold(
  paymentHash: string,
  providedPreimage?: string,
  receiver: NodeKey = "lagos"
): Promise<{ preimage: string; feeUnits: bigint; latencyMs: number }> {
  const db = getDb();
  let preimage: string | undefined;
  if (providedPreimage !== undefined) {
    preimage = normalizeHex32(providedPreimage) ?? undefined;
    if (!preimage || hashOfPreimage(preimage) !== paymentHash.toLowerCase()) {
      throw new Error("This release key does not match this payment, so nothing was paid");
    }
  } else {
    preimage = db.secrets[paymentHash];
  }
  if (!preimage) throw new Error("This payment has no stored secret, so it cannot be released");

  const t0 = performance.now();
  await rpc(receiver, "settle_invoice", { payment_hash: paymentHash, payment_preimage: preimage });
  const settleMs = performance.now() - t0;
  let polled: { result: PaymentResult; elapsedMs: number };
  try {
    polled = await pollUntil<PaymentResult>(
      "milan",
      "get_payment",
      { payment_hash: paymentHash },
      (p) => p.status === "Success" || p.status === "Failed",
      "the release to settle"
    );
  } catch (err) {
    // The receiving node took the key, so the money is on its way; only the
    // confirmation is late. The key is no longer a secret worth protecting.
    throw new SettlePending(preimage, err instanceof Error ? err.message : String(err));
  }
  const { result, elapsedMs } = polled;
  const latencyMs = settleMs + elapsedMs;
  if (result.status !== "Success") throw failure(result);
  delete db.secrets[paymentHash];
  return { preimage, feeUnits: fromHex(result.fee), latencyMs };
}

/**
 * settle_invoice was accepted but the sender's node has not confirmed the
 * payment yet. The stage must not be refunded; it is finished later.
 */
export class SettlePending extends Error {
  constructor(readonly preimage: string, detail: string) {
    super(`The payment was released and is still confirming (${detail}). It will show as paid shortly.`);
  }
}

/** Cancel the hold invoice. The locked funds return to the sender. */
export async function refundHold(paymentHash: string, receiver: NodeKey = "lagos"): Promise<void> {
  await rpc(receiver, "cancel_invoice", { payment_hash: paymentHash });
  delete getDb().secrets[paymentHash];
}
