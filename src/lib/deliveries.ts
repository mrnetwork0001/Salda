// What happens after the Fiber payment: the money becomes airtime, an
// electricity token, or a transfer into a bank account, through a payout
// provider running in its test mode.
//
// A delivery is queued when the payment settles and handled by the background
// engine, so a slow provider never holds up the payment itself. If the provider
// is not configured on this server, the delivery says so plainly instead of
// pretending: "not_connected".
//
// Server only.

import { getCorridor } from "./corridors";
import { getDb, newId, saveDb } from "./db";
import { mask, ProviderError } from "./providers/common";
import { flutterwaveConfigured, flutterwaveTestMode, ngTransferStatus, NG_BANKS, sendNgBankTransfer } from "./providers/flutterwave";
import { reloadlyConfigured, reloadlyTestMode, topUp } from "./providers/reloadly";
import { buyElectricity, vtpassConfigured, vtpassTestMode } from "./providers/vtpass";
import { ID_CHANNELS, idPayoutStatus, sendIdPayout, xenditConfigured, xenditTestMode } from "./providers/xendit";
import type { Delivery, DeliveryKind, DeliveryRequest, ProviderState, Receipt } from "./types";
import { currentCorridor } from "./world";

const MAX_ATTEMPTS = 3;
/** Stop asking about a transfer that has not settled after this long. */
const POLL_FOR_MS = 30 * 60 * 1000;

interface Route {
  provider: string;
  configured: () => boolean;
  testMode: () => boolean;
}

/** Which provider delivers each kind of payment in each corridor, or null when none does yet. */
function routeFor(kind: DeliveryKind, country: "NG" | "ID"): Route | null {
  if (kind === "airtime") {
    return { provider: "Reloadly", configured: reloadlyConfigured, testMode: reloadlyTestMode };
  }
  if (kind === "electricity") {
    return country === "NG"
      ? { provider: "VTpass", configured: vtpassConfigured, testMode: vtpassTestMode }
      : null;
  }
  return country === "NG"
    ? { provider: "Flutterwave", configured: flutterwaveConfigured, testMode: flutterwaveTestMode }
    : { provider: "Xendit", configured: xenditConfigured, testMode: xenditTestMode };
}

const countryOf = (): "NG" | "ID" => (getCorridor(currentCorridor()).recipient.currency.code === "NGN" ? "NG" : "ID");

/** What the send screen shows about each kind of delivery in the current corridor. */
export function providerStates(): { airtime: ProviderState; electricity: ProviderState; bank: ProviderState } {
  const country = countryOf();
  const state = (kind: DeliveryKind): ProviderState => {
    const r = routeFor(kind, country);
    return { provider: r?.provider ?? null, connected: !!r?.configured(), testMode: r ? r.testMode() : true };
  };
  return { airtime: state("airtime"), electricity: state("electricity"), bank: state("bank") };
}

/** The purposes on the send screen that turn into a delivery. */
export function deliveryKindOf(category: string): DeliveryKind | null {
  if (category === "Airtime & data") return "airtime";
  if (category === "Electricity") return "electricity";
  if (category === "Bank account") return "bank";
  return null;
}

/** Check what the sender typed before any money moves. */
export function checkDeliveryRequest(req: unknown, kind: DeliveryKind): DeliveryRequest {
  const r = (req && typeof req === "object" ? req : {}) as Record<string, unknown>;
  const target = typeof r.target === "string" ? r.target.trim().slice(0, 40) : "";
  const digitsOnly = target.replace(/[\s-]/g, "");
  if (kind === "airtime" && !/^\+?\d{10,14}$/.test(digitsOnly)) throw new Error("Enter the phone number to top up");
  if (kind === "electricity" && !/^\d{11,13}$/.test(digitsOnly)) throw new Error("Enter the prepaid meter number (11 to 13 digits)");
  if (kind === "bank") {
    if (!/^\d{6,20}$/.test(digitsOnly)) throw new Error("Enter the account number");
    const banks = countryOf() === "NG" ? NG_BANKS : ID_CHANNELS;
    if (!banks.some((b) => b.code === r.bank)) throw new Error("Choose the bank");
    if (countryOf() === "ID" && !(typeof r.accountName === "string" && r.accountName.trim())) {
      throw new Error("Add the account holder's name");
    }
  }
  return {
    kind,
    target,
    bank: typeof r.bank === "string" ? r.bank : undefined,
    accountName: typeof r.accountName === "string" ? r.accountName.trim().slice(0, 60) : undefined,
  };
}

/** Queue the delivery for a settled payment. The engine carries it out. */
export function queueDelivery(receipt: Receipt, req: DeliveryRequest): Delivery {
  const country = countryOf();
  const route = routeFor(req.kind, country);
  const now = new Date().toISOString();
  const banks = country === "NG" ? NG_BANKS : ID_CHANNELS;
  const delivery: Delivery = {
    id: newId("dl").slice(3),
    receiptId: receipt.id,
    kind: req.kind,
    provider: route?.provider ?? "none",
    testMode: route ? route.testMode() : true,
    target: req.target,
    bank: req.bank,
    bankName: banks.find((b) => b.code === req.bank)?.name,
    accountName: req.accountName,
    amountLocal: receipt.amountNgn,
    currency: getCorridor(currentCorridor()).recipient.currency.code,
    status: route?.configured() ? "queued" : "not_connected",
    detail: !route
      ? `${req.kind === "electricity" ? "Electricity tokens" : "This"} in ${getCorridor(currentCorridor()).recipient.country} are not connected yet. The money arrived on the recipient's side; nothing was delivered.`
      : route.configured()
        ? undefined
        : `${route.provider} is not connected on this server yet. The money arrived on the recipient's side; nothing was delivered.`,
    attempts: 0,
    createdAt: now,
    updatedAt: now,
  };
  const db = getDb();
  db.deliveries = [delivery, ...(db.deliveries ?? [])].slice(0, 300);
  return delivery;
}

/** Carry out queued deliveries and check on ones in progress. Called by the engine. */
export async function sweepDeliveries(): Promise<void> {
  const list = getDb().deliveries ?? [];
  for (const d of list) {
    if (d.status === "queued") await attempt(d);
    else if (d.status === "processing") await poll(d);
  }
}

async function attempt(d: Delivery): Promise<void> {
  d.attempts += 1;
  d.updatedAt = new Date().toISOString();
  const country = countryOf();
  try {
    if (d.kind === "airtime") {
      const r = await topUp({ phone: d.target, country, amount: d.amountLocal, id: d.id });
      d.status = "delivered";
      d.reference = r.reference;
      d.detail = `${r.delivered} of airtime on ${r.operator}`;
    } else if (d.kind === "electricity") {
      const r = await buyElectricity({ meter: d.target, amount: d.amountLocal, id: d.id });
      d.status = r.status;
      d.reference = r.reference;
      d.token = r.token;
      d.units = r.units;
      d.detail = [r.customer ? `Meter of ${r.customer}` : "", r.units ? `${r.units}` : ""].filter(Boolean).join(" · ") || undefined;
    } else if (country === "NG") {
      const r = await sendNgBankTransfer({ bank: d.bank!, account: d.target, amount: d.amountLocal, id: d.id, narration: "Salda: money from family abroad" });
      d.status = r.status;
      d.reference = r.transferId;
      d.accountName = r.accountName ?? d.accountName;
      d.detail = r.status === "processing" ? "The bank transfer is on its way" : r.detail;
    } else {
      const r = await sendIdPayout({ channel: d.bank!, account: d.target, holder: d.accountName ?? "", amount: d.amountLocal, id: d.id, description: "Salda: money from family abroad" });
      d.status = r.status;
      d.reference = r.payoutId;
      d.detail = r.status === "processing" ? "The transfer is on its way" : r.detail;
    }
  } catch (err) {
    const retry = err instanceof ProviderError && err.retry && d.attempts < MAX_ATTEMPTS;
    d.status = retry ? "queued" : "failed";
    d.detail = err instanceof Error ? err.message : String(err);
  }
  saveDb();
}

const lastPoll = new Map<string, number>();

async function poll(d: Delivery): Promise<void> {
  if (d.kind !== "bank" || !d.reference) return;
  if (Date.now() - (lastPoll.get(d.id) ?? 0) < 15_000) return;
  lastPoll.set(d.id, Date.now());
  try {
    const r = countryOf() === "NG" ? await ngTransferStatus(d.reference) : await idPayoutStatus(d.reference);
    if (r.status === "processing") {
      if (Date.now() - Date.parse(d.createdAt) > POLL_FOR_MS) {
        d.status = "failed";
        d.detail = "The bank had not confirmed the transfer after 30 minutes";
      } else return;
    } else {
      d.status = r.status;
      d.detail = r.status === "delivered" ? "Paid into the account" : r.detail || "The bank turned the transfer down";
    }
    d.updatedAt = new Date().toISOString();
    saveDb();
  } catch {
    // Try again on a later poll.
  }
}

/** A delivery as anyone holding the receipt may see it: account and meter numbers masked. */
export function publicDelivery(d: Delivery | undefined): Delivery | undefined {
  if (!d) return undefined;
  return { ...d, target: mask(d.target) };
}

export function deliveryOf(receiptId: string): Delivery | undefined {
  return (getDb().deliveries ?? []).find((d) => d.receiptId === receiptId);
}
