// Sending from the sender's own wallet (a channel whose keys live in their
// browser, through Salda's LSP; see lsp.ts).
//
//   1. prepare: Salda makes an ordinary invoice on the recipient's node, exactly
//      as for any send, and hands the browser the invoice;
//   2. the browser pays it from its own channel, signing every channel update
//      itself; Salda's node in Milan is not involved;
//   3. confirm: Salda reads the recipient's node, and only once that node says
//      Paid does it write the receipt and start any airtime or bill delivery.
//
// The invoice's preimage stays on this server (and on the recipient node) until
// the payment settles, like every other send. Server only.

import { getDb, newId, type OwnSend } from "./db";
import type { GetInvoiceResult, NewInvoiceResult } from "./fiber-rpc";
import { hasLsp, pollUntil, rpc } from "./gateway";
import { eurToUnits, getAsset, toHex } from "./money";
import {
  addReceipt,
  hashInUse,
  hashOfPreimage,
  invoiceBase,
  newSecret,
  normalizeHex32,
  rememberHash,
  SettlePending,
} from "./payments";
import type { DeliveryRequest, NodeKey, Receipt } from "./types";

const HOUR = 3600_000;

/** The most the sender's wallet may pay in fees: 1% of the amount, at least 0.1 CKB. */
function maxFeeUnits(amountEur: number): bigint {
  const asset = getAsset();
  const floor = 10n ** BigInt(asset.decimals) / 10n;
  const pct = eurToUnits(amountEur, asset) / 100n;
  return pct > floor ? pct : floor;
}

export async function prepareOwnSend(input: {
  amountEur: number;
  title: string;
  counterparty: string;
  deliver: DeliveryRequest | null;
}): Promise<{ id: string; invoice: string; amountUnits: string; maxFeeUnits: string }> {
  if (!hasLsp()) throw new Error("Your own wallet is not available on this Salda.");
  const db = getDb();
  // Forget unpaid sends after an hour; their invoices expired long before.
  db.ownSends = (db.ownSends ?? []).filter((s) => Date.now() - Date.parse(s.createdAt) < HOUR);
  const { preimage, paymentHash } = newSecret();
  const invoice = await rpc<NewInvoiceResult>(
    "lagos",
    "new_invoice",
    { ...invoiceBase(input.amountEur, `Salda: ${input.title}`), expiry: toHex(600), payment_preimage: preimage },
    { note: "for your own wallet to pay" }
  );
  const send: OwnSend = {
    id: newId("own").slice(4),
    paymentHash,
    preimage,
    invoice: invoice.invoice_address,
    amountEur: input.amountEur,
    title: input.title,
    counterparty: input.counterparty,
    deliver: input.deliver,
    createdAt: new Date().toISOString(),
  };
  db.ownSends.unshift(send);
  return {
    id: send.id,
    invoice: send.invoice,
    amountUnits: toHex(eurToUnits(input.amountEur)),
    maxFeeUnits: toHex(maxFeeUnits(input.amountEur)),
  };
}

/**
 * Write the receipt once the recipient's node has been paid. The fee and timing
 * come from the sender's browser, which made the payment; they are shown, not
 * trusted for anything else (the fee is capped at what the browser was allowed).
 */
export async function confirmOwnSend(
  id: string,
  reported: { feeUnits?: unknown; latencyMs?: unknown }
): Promise<{ receipt: Receipt; deliver: DeliveryRequest | null }> {
  const db = getDb();
  const send = (db.ownSends ?? []).find((s) => s.id === id);
  if (!send) throw new Error("This payment is not waiting to be confirmed.");
  await pollUntil<GetInvoiceResult>(
    "lagos",
    "get_invoice",
    { payment_hash: send.paymentHash },
    (i) => i.status === "Paid",
    "your payment to arrive",
    30_000
  );
  let fee = 0n;
  try {
    fee = BigInt(String(reported.feeUnits ?? "0"));
  } catch {
    fee = 0n;
  }
  const cap = maxFeeUnits(send.amountEur);
  if (fee < 0n || fee > cap) fee = cap;
  const latency = Number(reported.latencyMs);
  const receipt = addReceipt({
    kind: "direct",
    title: send.title,
    counterparty: send.counterparty,
    amountEur: send.amountEur,
    paymentHash: send.paymentHash,
    preimage: send.preimage,
    feeUnits: fee,
    latencyMs: Number.isFinite(latency) && latency > 0 ? Math.min(latency, 600_000) : 1,
    startedAt: send.createdAt,
    ownWallet: true,
  });
  db.ownSends = (db.ownSends ?? []).filter((s) => s.id !== id);
  return { receipt, deliver: send.deliver };
}

// ---------- Protected stages set aside from the sender's own wallet ----------

/**
 * Make the hold invoice for a stage the sender's own wallet will pay. The
 * release key's hash comes from the sender's device, as for every protected
 * stage; Salda never has the key. The browser then pays this invoice from its
 * own channel and the payment stays held until the stage is approved or refunded.
 */
export async function prepareOwnHold(
  amountEur: number,
  description: string,
  windowSec: number,
  senderPaymentHash: unknown,
  receiver: NodeKey
): Promise<{ paymentHash: string; invoice: string; amountUnits: string; maxFeeUnits: string }> {
  if (!hasLsp()) throw new Error("Your own wallet is not available on this Salda.");
  const hash = normalizeHex32(senderPaymentHash);
  if (!hash) throw new Error("The release key fingerprint is not valid. Reload the page and try again.");
  if (hashInUse(hash)) throw new Error("This release key was already used. Reload the page and try again.");
  const sixteenHours = 16 * 3600;
  const fourteenDays = 14 * 24 * 3600;
  const invoice = await rpc<NewInvoiceResult>(
    receiver,
    "new_invoice",
    {
      ...invoiceBase(amountEur, description),
      expiry: toHex(600),
      payment_hash: hash,
      ...(windowSec >= sixteenHours ? { final_expiry_delta: toHex(Math.min(windowSec + 3600, fourteenDays) * 1000) } : {}),
    },
    { note: "for your own wallet to set aside" }
  );
  rememberHash(hash);
  return {
    paymentHash: hash,
    invoice: invoice.invoice_address,
    amountUnits: toHex(eurToUnits(amountEur)),
    maxFeeUnits: toHex(maxFeeUnits(amountEur)),
  };
}

/** Wait until the receiving node holds the own wallet's payment; cancel the invoice if it never comes. */
export async function awaitOwnHold(receiver: NodeKey, paymentHash: string): Promise<void> {
  try {
    await pollUntil<GetInvoiceResult>(
      receiver,
      "get_invoice",
      { payment_hash: paymentHash },
      (i) => i.status === "Received",
      "your wallet's payment to be held",
      30_000
    );
  } catch (err) {
    await rpc(receiver, "cancel_invoice", { payment_hash: paymentHash }).catch(() => undefined);
    throw err;
  }
}

/**
 * Release a stage the own wallet paid: settle with the sender's key, then read
 * the receiving node until it says Paid. (Salda's sender node did not pay, so
 * there is no payment of Salda's own to watch.)
 */
export async function releaseOwnHold(
  paymentHash: string,
  preimage: string,
  receiver: NodeKey
): Promise<{ preimage: string; feeUnits: bigint; latencyMs: number }> {
  const key = normalizeHex32(preimage);
  if (!key || hashOfPreimage(key) !== paymentHash.toLowerCase()) {
    throw new Error("This release key does not match this payment, so nothing was paid");
  }
  const t0 = performance.now();
  await rpc(receiver, "settle_invoice", { payment_hash: paymentHash, payment_preimage: key });
  const settleMs = performance.now() - t0;
  try {
    const { elapsedMs } = await pollUntil<GetInvoiceResult>(
      receiver,
      "get_invoice",
      { payment_hash: paymentHash },
      (i) => i.status === "Paid",
      "the release to settle"
    );
    return { preimage: key, feeUnits: 0n, latencyMs: settleMs + elapsedMs };
  } catch (err) {
    throw new SettlePending(key, err instanceof Error ? err.message : String(err));
  }
}
