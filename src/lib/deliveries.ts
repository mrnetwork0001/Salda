// What happens after the Fiber payment: the money becomes airtime, a data bundle,
// an electricity token, or a transfer into a bank account.
//
// Nigerian airtime and data are real, through ClubKonnect, within a small daily
// budget (real-budget.ts); outside it, airtime runs in VTpass's test mode and the
// delivery says so. Electricity and bank payouts run in their providers' test
// modes. A provider that is not configured on this server leaves the delivery as
// "not_connected", in plain words, instead of pretending.
//
// A delivery is queued when the payment settles and handled by the background
// engine, so a slow provider never holds up the payment itself.
//
// Server only.

import { getCorridor } from "./corridors";
import { getDb, newId, saveDb } from "./db";
import { detectNetwork, isNetwork, ngLocal, NETWORK_NAMES, type Network } from "./ng-networks";
import { buyAirtime, buyData, clubkonnectConfigured, dataPlans, queryPurchase } from "./providers/clubkonnect";
import { mask, ProviderError } from "./providers/common";
import { flutterwaveConfigured, flutterwaveTestMode, ngTransferStatus, NG_BANKS, sendNgBankTransfer } from "./providers/flutterwave";
import { reloadlyConfigured, reloadlyTestMode, topUp } from "./providers/reloadly";
import { buyAirtimeVt, buyElectricity, requeryVt, vtpassConfigured, vtpassTestMode } from "./providers/vtpass";
import { ID_CHANNELS, idPayoutStatus, sendIdPayout, xenditConfigured, xenditTestMode } from "./providers/xendit";
import { realLeftToday, realLimits, realRefusal, releaseReal, reserveReal } from "./real-budget";
import type { Delivery, DeliveryKind, DeliveryRequest, ProviderState, Receipt } from "./types";
import { currentCorridor } from "./world";

const MAX_ATTEMPTS = 3;
/** Stop asking about a purchase or transfer that has not settled after this long. */
const POLL_FOR_MS = 30 * 60 * 1000;

const countryOf = (): "NG" | "ID" => (getCorridor(currentCorridor()).recipient.currency.code === "NGN" ? "NG" : "ID");
const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

const realTopups = () => clubkonnectConfigured() && realLimits().enabled;

/** What the send screen shows about each kind of delivery in the current corridor. */
export function providerStates(): { airtime: ProviderState; data: ProviderState; electricity: ProviderState; bank: ProviderState } {
  const ng = countryOf() === "NG";
  const real = (fallback: string | null): ProviderState => ({
    provider: "ClubKonnect",
    connected: true,
    testMode: false,
    realUpTo: realLimits().perSend,
    realLeftToday: realLeftToday(),
    fallback,
  });
  const vt: ProviderState = { provider: "VTpass", connected: vtpassConfigured(), testMode: vtpassTestMode() };
  const airtime: ProviderState = !ng
    ? { provider: "Reloadly", connected: reloadlyConfigured(), testMode: reloadlyTestMode() }
    : realTopups()
      ? real(vtpassConfigured() ? "VTpass" : null)
      : vt.connected
        ? vt
        : { provider: "ClubKonnect", connected: false, testMode: true };
  const data: ProviderState = !ng
    ? { provider: null, connected: false, testMode: true }
    : realTopups()
      ? real(null)
      : { provider: "ClubKonnect", connected: false, testMode: true };
  const electricity: ProviderState = ng ? vt : { provider: null, connected: false, testMode: true };
  const bank: ProviderState = ng
    ? { provider: "Flutterwave", connected: flutterwaveConfigured(), testMode: flutterwaveTestMode() }
    : { provider: "Xendit", connected: xenditConfigured(), testMode: xenditTestMode() };
  return { airtime, data, electricity, bank };
}

/** The purposes on the send screen that turn into a delivery. */
export function deliveryKindOf(category: string, deliver?: unknown): DeliveryKind | null {
  if (category === "Airtime & data") {
    return (deliver as { kind?: unknown } | undefined)?.kind === "data" ? "data" : "airtime";
  }
  if (category === "Electricity") return "electricity";
  if (category === "Bank account") return "bank";
  return null;
}

/** Check what the sender typed before any money moves. `amountLocal` is what the payment will deliver. */
export async function checkDeliveryRequest(req: unknown, kind: DeliveryKind, amountLocal: number): Promise<DeliveryRequest> {
  const r = (req && typeof req === "object" ? req : {}) as Record<string, unknown>;
  const target = typeof r.target === "string" ? r.target.trim().slice(0, 40) : "";
  const digitsOnly = target.replace(/[\s-]/g, "");
  const ng = countryOf() === "NG";
  const out: DeliveryRequest = { kind, target };

  if (kind === "airtime" || kind === "data") {
    if (ng) {
      const local = ngLocal(target);
      if (!local) throw new Error("Enter a Nigerian phone number, e.g. 0803 555 0142");
      const network: Network | null = isNetwork(r.network) ? r.network : detectNetwork(local);
      if (!network) throw new Error("Choose the mobile network");
      out.target = local;
      out.network = network;
    } else if (!/^\+?\d{10,14}$/.test(digitsOnly)) {
      throw new Error("Enter the phone number to top up");
    }
  }
  if (kind === "data") {
    if (!ng) throw new Error("Data bundles are available in Nigeria only for now");
    if (!realTopups()) throw new Error("Data bundles are not connected on this server yet");
    const plan = (await dataPlans(out.network as Network)).find((p) => p.code === r.plan);
    if (!plan) throw new Error("Choose a data bundle");
    if (plan.amount > amountLocal + 1) throw new Error("The amount is less than the bundle's price");
    const refusal = realRefusal(plan.amount);
    if (refusal) throw new Error(`${refusal}. Try airtime instead.`);
    out.plan = plan.code;
    out.planName = plan.name;
    out.planPrice = plan.amount;
  }
  if (kind === "electricity" && !/^\d{11,13}$/.test(digitsOnly)) throw new Error("Enter the prepaid meter number (11 to 13 digits)");
  if (kind === "bank") {
    if (!/^\d{6,20}$/.test(digitsOnly)) throw new Error("Enter the account number");
    const banks = ng ? NG_BANKS : ID_CHANNELS;
    if (!banks.some((b) => b.code === r.bank)) throw new Error("Choose the bank");
    if (!ng && !(typeof r.accountName === "string" && r.accountName.trim())) throw new Error("Add the account holder's name");
    out.bank = r.bank as string;
    out.accountName = typeof r.accountName === "string" ? r.accountName.trim().slice(0, 60) : undefined;
  }
  return out;
}

/** Queue the delivery for a settled payment. The engine carries it out. */
export function queueDelivery(receipt: Receipt, req: DeliveryRequest): Delivery {
  const ng = countryOf() === "NG";
  const corridor = getCorridor(currentCorridor());
  const now = new Date().toISOString();
  const banks = ng ? NG_BANKS : ID_CHANNELS;
  const d: Delivery = {
    id: newId("dl").slice(3),
    receiptId: receipt.id,
    kind: req.kind,
    provider: "none",
    testMode: true,
    target: req.target,
    bank: req.bank,
    bankName: banks.find((b) => b.code === req.bank)?.name,
    accountName: req.accountName,
    network: req.network,
    plan: req.plan,
    planName: req.planName,
    amountLocal: req.kind === "data" ? req.planPrice! : Math.floor(receipt.amountNgn),
    currency: corridor.recipient.currency.code,
    status: "queued",
    attempts: 0,
    createdAt: now,
    updatedAt: now,
  };
  const notConnected = (provider: string | null, what: string) => {
    d.provider = provider ?? "none";
    d.status = "not_connected";
    d.detail =
      req.kind === "bank"
        ? `The money arrived on the recipient's side in Salda. On this test network no real ${corridor.recipient.currency.code} is paid out; on mainnet, the payout to the bank goes through a licensed partner${provider ? ` (${provider})` : ""}.`
        : `The money arrived on the recipient's side in Salda. ${what} in ${corridor.recipient.country} are added with mainnet${provider ? `, through ${provider}` : ""}.`;
  };

  if (req.kind === "airtime" && ng) {
    const why = realTopups() ? realRefusal(d.amountLocal) : null;
    if (realTopups() && !why && reserveReal(d.id, d.amountLocal)) {
      d.provider = "ClubKonnect";
      d.testMode = false;
    } else if (vtpassConfigured()) {
      d.provider = "VTpass";
      d.testMode = vtpassTestMode();
      if (why) d.detail = `${why}, so it ran in VTpass's test mode.`;
    } else notConnected("ClubKonnect", "Airtime top-ups");
  } else if (req.kind === "data") {
    d.provider = "ClubKonnect";
    if (reserveReal(d.id, d.amountLocal)) d.testMode = false;
    else {
      d.status = "failed";
      d.detail = "Today's budget for real top-ups ran out just before this payment. The money arrived on the recipient's side; no data was bought.";
    }
  } else if (req.kind === "airtime") {
    if (reloadlyConfigured()) {
      d.provider = "Reloadly";
      d.testMode = reloadlyTestMode();
    } else notConnected("Reloadly", "Airtime top-ups");
  } else if (req.kind === "electricity") {
    if (ng && vtpassConfigured()) {
      d.provider = "VTpass";
      d.testMode = vtpassTestMode();
    } else notConnected(ng ? "VTpass" : null, "Electricity tokens");
  } else if (ng) {
    if (flutterwaveConfigured()) {
      d.provider = "Flutterwave";
      d.testMode = flutterwaveTestMode();
    } else notConnected("Flutterwave", "Bank transfers");
  } else if (xenditConfigured()) {
    d.provider = "Xendit";
    d.testMode = xenditTestMode();
  } else notConnected("Xendit", "Bank transfers");

  const db = getDb();
  db.deliveries = [d, ...(db.deliveries ?? [])].slice(0, 300);
  return d;
}

/** Carry out queued deliveries and check on ones in progress. Called by the engine. */
export async function sweepDeliveries(): Promise<void> {
  const list = getDb().deliveries ?? [];
  for (const d of list) {
    if (d.status === "queued") await attempt(d);
    else if (d.status === "processing") await poll(d);
  }
}

const networkName = (d: Delivery) => (isNetwork(d.network) ? NETWORK_NAMES[d.network] : "");

/** "₦734 of MTN airtime" or "MTN 1GB - 30 days (₦500)", for a real top-up. */
function deliveredLine(d: Delivery, waiting: boolean): string {
  const what =
    d.kind === "data"
      ? `${networkName(d)} ${d.planName ?? "data"} (${naira(d.amountLocal)})`
      : `${naira(d.amountLocal)} of ${networkName(d)} airtime`;
  return waiting ? `${what}: sent to the network, waiting for it to confirm` : `${what}, delivered for real`;
}

async function attempt(d: Delivery): Promise<void> {
  d.attempts += 1;
  d.updatedAt = new Date().toISOString();
  const ng = d.currency === "NGN";
  const note = d.detail;
  try {
    if (d.provider === "ClubKonnect") {
      // Never bought twice: ClubKonnect answers "processing" when unsure, and we ask again later.
      const r =
        d.kind === "data"
          ? await buyData(d.id, d.network as Network, d.plan!, d.target)
          : await buyAirtime(d.id, d.network as Network, d.amountLocal, d.target);
      d.reference = r.requestId;
      d.status = r.status;
      if (r.status === "failed") {
        releaseReal(d.id);
        d.detail = `ClubKonnect turned it down${r.message ? ` (${r.message})` : ""}. Nothing was charged.`;
      } else d.detail = deliveredLine(d, r.status === "processing");
    } else if (d.kind === "airtime" && ng) {
      const r = await buyAirtimeVt({ network: d.network as Network, phone: d.target, amount: d.amountLocal, id: d.id });
      d.status = r.status;
      d.reference = r.reference;
      d.detail = [note, `${naira(d.amountLocal)} of ${networkName(d)} airtime went to VTpass's test number; nothing real was sent.`]
        .filter(Boolean)
        .join(" ");
    } else if (d.kind === "airtime") {
      const r = await topUp({ phone: d.target, country: "ID", amount: d.amountLocal, id: d.id });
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
    } else if (ng) {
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
  if (!d.reference) return;
  if (Date.now() - (lastPoll.get(d.id) ?? 0) < 15_000) return;
  lastPoll.set(d.id, Date.now());
  try {
    let r: { status: "delivered" | "processing" | "failed"; detail?: string; message?: string };
    if (d.provider === "ClubKonnect") r = await queryPurchase(d.reference);
    else if (d.provider === "VTpass") r = await requeryVt(d.reference);
    else if (d.kind === "bank") r = d.currency === "NGN" ? await ngTransferStatus(d.reference) : await idPayoutStatus(d.reference);
    else return;

    if (r.status === "processing") {
      if (Date.now() - Date.parse(d.createdAt) <= POLL_FOR_MS) return;
      d.status = "failed";
      d.detail = `${d.provider} had not confirmed it after 30 minutes`;
    } else if (d.provider === "ClubKonnect") {
      d.status = r.status;
      if (r.status === "failed") {
        releaseReal(d.id);
        d.detail = `The network turned it down${r.message ? ` (${r.message})` : ""}. ClubKonnect refunds failed top-ups.`;
      } else d.detail = deliveredLine(d, false);
    } else {
      d.status = r.status;
      if (r.status === "failed") d.detail = r.detail || "The provider turned it down";
      else if (d.kind === "bank") d.detail = "Paid into the account";
    }
    d.updatedAt = new Date().toISOString();
    saveDb();
  } catch {
    // Try again on a later poll.
  }
}

/** A delivery as anyone holding the receipt may see it: phone, account and meter numbers masked. */
export function publicDelivery(d: Delivery | undefined): Delivery | undefined {
  if (!d) return undefined;
  return { ...d, target: mask(d.target) };
}

export function deliveryOf(receiptId: string): Delivery | undefined {
  return (getDb().deliveries ?? []).find((x) => x.receiptId === receiptId);
}
