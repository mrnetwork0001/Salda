// "Mum asks, you pay": a family member at home asks for money with a link.
//
// Fiber shape: asking creates an ordinary Fiber invoice on the receiving
// (Lagos or Surabaya) node. Paying is the sending (Milan or Kuala Lumpur) node paying that invoice string,
// exactly as any Fiber wallet would pay an invoice it was handed. Declining,
// withdrawing or letting it expire cancels the invoice so it can no longer be
// paid.

import { randomBytes, timingSafeEqual } from "crypto";
import { getDb, newId, saveDb } from "./db";
import type { NewInvoiceResult, PaymentResult } from "./fiber-rpc";
import { pollUntil, rpc, withAction } from "./gateway";
import { round6 } from "./corridors";
import { currentRateInfo, eurToUnits, fromHex, getAsset, getCurrency, getMode, recipientPerEur, toHex, worldMoney } from "./money";
import { addReceipt, assertAvailable, newSecret, paymentFailure } from "./payments";
import type { PaymentRequest, PublicPaymentRequest, RequestView } from "./types";
import { currentCorridor } from "./world";

export const REQUEST_PURPOSES = ["Electricity", "School fees", "Food", "Medicine", "Rent", "Other"] as const;

const DAY = 24 * 3600;
const MAX_OPEN = 25;
const KEEP = 100;

function requests(): PaymentRequest[] {
  const db = getDb();
  // Data files written before requests existed have no array.
  db.requests ??= [];
  return db.requests;
}

function clean(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** An amount in the recipient's currency of the current corridor: ₦20,000 or Rp 100.000. */
const LOCAL = (n: number) => worldMoney().l(n);

export function publicRequest(r: PaymentRequest): PublicPaymentRequest {
  const { manageToken: _token, ...visible } = r;
  return visible;
}

export function requestView(id: string): RequestView | null {
  const r = requests().find((x) => x.id === id);
  if (!r) return null;
  const receipt = r.receiptId ? getDb().receipts.find((x) => x.id === r.receiptId) ?? null : null;
  return {
    mode: getMode(),
    corridor: r.corridor ?? currentCorridor(),
    eurNgn: recipientPerEur(),
    rate: currentRateInfo(),
    request: publicRequest(r),
    receipt,
    now: Date.now(),
  };
}

/** Newest first, for the sender's app. */
export function requestsForSender(): PublicPaymentRequest[] {
  return requests().slice(0, 30).map(publicRequest);
}

/** Create the request and the Fiber invoice behind it. */
export async function createRequest(input: {
  from: unknown;
  purpose: unknown;
  note?: unknown;
  amountNgn: unknown;
  ttlSec?: unknown;
}): Promise<{ request: PaymentRequest; manageToken: string }> {
  const list = requests();
  // Asked in the recipient's currency (naira or rupiah); paid in the sender's (euros or ringgit).
  const m = worldMoney();
  const { send, request: limits } = m.corridor;
  const localPerSend = m.localPerEur / m.corridor.sender.perEur;
  const amountNgn = Math.round(Number(input.amountNgn));
  if (!(amountNgn >= limits.minLocal)) throw new Error(`Ask for at least ${LOCAL(limits.minLocal)}`);
  const inSend = Math.round((amountNgn / localPerSend) * 100) / 100;
  if (inSend > send.max) throw new Error(`Ask for at most ${LOCAL(Math.floor(send.max * localPerSend))} at a time`);
  const amountEur = round6(inSend / m.corridor.sender.perEur);
  if (list.filter((r) => r.status === "OPEN").length >= MAX_OPEN) {
    throw new Error("There are too many open requests. Wait for some to be answered first.");
  }

  const from = clean(input.from, 40) || m.corridor.people.mum;
  const purpose = clean(input.purpose, 40) || "Other";
  const note = clean(input.note, 160) || undefined;
  // A day by default. Shorter windows are allowed so the expiry can be shown in a demo.
  const ttlSec = Math.min(Math.max(Math.round(Number(input.ttlSec) || DAY), 30), 3 * DAY);

  const { preimage, paymentHash } = newSecret();
  const asset = getAsset();
  const description = `Salda request: ${from} asks for ${LOCAL(amountNgn)} for ${purpose}`.slice(0, 120);

  const request = await withAction(`${from} asks for ${LOCAL(amountNgn)} · ${purpose}`, async () => {
    const invoice = await rpc<NewInvoiceResult>("lagos", "new_invoice", {
      amount: toHex(eurToUnits(amountEur, asset)),
      currency: getCurrency(),
      description,
      hash_algorithm: "sha256",
      expiry: toHex(ttlSec),
      payment_preimage: preimage,
      ...(asset.udtTypeScript ? { udt_type_script: asset.udtTypeScript } : {}),
    });
    const now = Date.now();
    const created: PaymentRequest = {
      id: newId("rq").slice(3) + randomBytes(2).toString("hex"),
      manageToken: randomBytes(16).toString("hex"),
      from,
      purpose,
      note,
      amountNgn,
      amountEur,
      invoice: invoice.invoice_address,
      paymentHash,
      status: "OPEN",
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + ttlSec * 1000).toISOString(),
      mode: getMode(),
      corridor: currentCorridor(),
    };
    // The receiving node keeps its own copy of the preimage. Salda keeps one
    // server-side only so it can write the receipt once the payment settles.
    getDb().secrets[paymentHash] = preimage;
    list.unshift(created);
    return created;
  });

  // Keep the file small: drop the oldest answered requests.
  if (list.length > KEEP) {
    const db = getDb();
    db.requests = [...list.filter((r) => r.status === "OPEN"), ...list.filter((r) => r.status !== "OPEN")]
      .slice(0, KEEP)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }
  saveDb();
  return { request, manageToken: request.manageToken };
}

function find(id: string): PaymentRequest {
  const r = requests().find((x) => x.id === id);
  if (!r) throw new Error("This request was not found");
  return r;
}

function assertOpen(r: PaymentRequest): void {
  if (r.status === "PAID") throw new Error("This request has already been paid");
  if (r.status === "DECLINED") throw new Error("This request was declined");
  if (r.status === "WITHDRAWN") throw new Error(`${r.from} withdrew this request`);
  if (r.status === "EXPIRED" || Date.parse(r.expiresAt) <= Date.now()) throw new Error("This request has expired");
}

/**
 * The demo has no sign-in, so a request link can be paid by whoever opens it.
 * To bound what that can cost, requests paid in any 24 hours may not add up to
 * more than one maximum send (€500 or RM2,400).
 */
function assertWithinDailyLimit(r: PaymentRequest): void {
  const m = worldMoney();
  const capEur = m.corridor.send.max / m.corridor.sender.perEur;
  const since = Date.now() - DAY * 1000;
  const paidToday = requests()
    .filter((x) => x.status === "PAID" && x.closedAt && Date.parse(x.closedAt) >= since)
    .reduce((sum, x) => sum + x.amountEur, 0);
  if (paidToday + r.amountEur > capEur + 1e-9) {
    throw new Error(
      `Requests paid in a day are limited to ${m.s(capEur)} in this demo, and this one would go over.`
    );
  }
}

/** The sender's node pays the invoice string, then waits for it to settle. */
export async function payRequest(id: string): Promise<PaymentRequest> {
  const r = find(id);
  assertOpen(r);
  await assertAvailable(r.amountEur);
  assertWithinDailyLimit(r);
  const startedAt = new Date().toISOString();

  await withAction(`Pay ${r.from}'s request · ${LOCAL(r.amountNgn)} · ${r.purpose}`, async () => {
    const t0 = performance.now();
    const sent = await rpc<PaymentResult>("milan", "send_payment", { invoice: r.invoice });
    let final = sent;
    let latencyMs = performance.now() - t0;
    if (sent.status !== "Success" && sent.status !== "Failed") {
      const polled = await pollUntil<PaymentResult>(
        "milan",
        "get_payment",
        { payment_hash: r.paymentHash },
        (p) => p.status === "Success" || p.status === "Failed",
        "the payment to settle"
      );
      final = polled.result;
      latencyMs += polled.elapsedMs;
    }
    if (final.status !== "Success") throw paymentFailure(final);

    const db = getDb();
    // Settled: the preimage is now public proof of payment. Prefer the one the
    // network returned; fall back to the copy kept when the invoice was made.
    const preimage = final.payment_preimage || db.secrets[r.paymentHash];
    const receipt = addReceipt({
      kind: "direct",
      title: `${r.from}'s request: ${r.purpose}`,
      counterparty: r.from,
      amountEur: r.amountEur,
      paymentHash: r.paymentHash,
      preimage: preimage ?? "",
      feeUnits: fromHex(final.fee),
      latencyMs,
      startedAt,
    });
    // The request was made in the recipient's currency: keep the exact figure that was asked for.
    receipt.amountNgn = r.amountNgn;
    receipt.requestId = r.id;
    delete db.secrets[r.paymentHash];

    r.status = "PAID";
    r.closedAt = receipt.settledAt;
    r.receiptId = receipt.id;
    r.latencyMs = receipt.latencyMs;
  });
  return r;
}

async function cancelInvoice(r: PaymentRequest): Promise<void> {
  // An invoice the node has already expired may refuse to cancel; either way it can no longer be paid.
  await rpc("lagos", "cancel_invoice", { payment_hash: r.paymentHash }).catch(() => undefined);
  delete getDb().secrets[r.paymentHash];
}

/** The sender says no, kindly. */
export async function declineRequest(id: string, message: unknown): Promise<PaymentRequest> {
  const r = find(id);
  assertOpen(r);
  await withAction(`Decline ${r.from}'s request · ${r.purpose}`, async () => {
    await cancelInvoice(r);
    r.status = "DECLINED";
    r.declineMessage = clean(message, 200) || undefined;
    r.closedAt = new Date().toISOString();
  });
  return r;
}

function tokenMatches(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** The person who asked takes it back. */
export async function withdrawRequest(id: string, token: unknown): Promise<PaymentRequest> {
  const r = find(id);
  if (typeof token !== "string" || !tokenMatches(token, r.manageToken)) {
    throw new Error("Only the person who asked can withdraw this request");
  }
  assertOpen(r);
  await withAction(`${r.from} withdraws a request · ${r.purpose}`, async () => {
    await cancelInvoice(r);
    r.status = "WITHDRAWN";
    r.closedAt = new Date().toISOString();
  });
  return r;
}

/** Close requests whose time is up and cancel their invoices. */
export async function sweepExpiredRequests(): Promise<void> {
  const now = Date.now();
  for (const r of requests()) {
    if (r.status !== "OPEN" || Date.parse(r.expiresAt) > now) continue;
    await withAction(`${r.from}'s request expired · ${r.purpose}`, async () => {
      await cancelInvoice(r);
      r.status = "EXPIRED";
      r.closedAt = new Date().toISOString();
    }).catch(() => undefined);
  }
}
