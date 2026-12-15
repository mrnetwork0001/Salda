// Real Nigerian airtime and data through ClubKonnect (Nellobytes), ported from
// Ponte. There is no sandbox: every purchase spends real naira from the
// ClubKonnect wallet, so deliveries.ts only routes here within the daily budget
// in real-budget.ts. Needs CLUBKONNECT_USER_ID and CLUBKONNECT_API_KEY.
//
// Each purchase carries our own RequestID ("SD" + delivery id), which is also how
// we ask about it later, so a lost response never loses the purchase.
//
// Server only.

import type { Network } from "../ng-networks";

const BASE_URL = "https://www.nellobytesystems.com";

export function clubkonnectConfigured(): boolean {
  return !!(process.env.CLUBKONNECT_USER_ID && process.env.CLUBKONNECT_API_KEY);
}

type Json = Record<string, unknown>;

async function get<T = Json>(endpoint: string, params: Record<string, string | number> = {}, timeoutMs = 45_000): Promise<T> {
  const query = new URLSearchParams({
    UserID: process.env.CLUBKONNECT_USER_ID ?? "",
    APIKey: process.env.CLUBKONNECT_API_KEY ?? "",
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  });
  const res = await fetch(`${BASE_URL}/${endpoint}?${query}`, { signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`ClubKonnect ${endpoint} answered ${res.status}`);
  }
}

export async function walletBalance(): Promise<number> {
  const json = await get<{ balance?: string }>("APIWalletBalanceV1.asp", {}, 15_000);
  return Number(String(json.balance ?? "").replace(/,/g, ""));
}

const NETWORK_CODES: Record<Network, string> = { mtn: "01", glo: "02", etisalat: "03", airtel: "04" };
const DATA_KEYS: Record<Network, string> = { mtn: "MTN", glo: "Glo", etisalat: "m_9mobile", airtel: "Airtel" };

export interface DataPlan {
  code: string;
  name: string;
  /** Price in naira. */
  amount: number;
}

const g = globalThis as unknown as { __saldaCkPlans?: { at: number; json: Json } };

/** Data bundles for a network, cheapest first. The catalogue is cached for 30 minutes. */
export async function dataPlans(network: Network): Promise<DataPlan[]> {
  if (!g.__saldaCkPlans || Date.now() - g.__saldaCkPlans.at > 30 * 60_000) {
    g.__saldaCkPlans = { at: Date.now(), json: await get("APIDatabundlePlansV2.asp", {}, 15_000) };
  }
  type Entry = { PRODUCT?: Record<string, string>[] }[];
  const entries = (g.__saldaCkPlans.json.MOBILE_NETWORK as Record<string, Entry> | undefined)?.[DATA_KEYS[network]];
  return (entries?.[0]?.PRODUCT ?? [])
    .map((p) => ({ code: String(p.PRODUCT_ID), name: String(p.PRODUCT_NAME), amount: Number(p.PRODUCT_AMOUNT) }))
    .filter((p) => p.code && p.amount > 0)
    .sort((a, b) => a.amount - b.amount);
}

export interface CkResult {
  status: "delivered" | "processing" | "failed";
  requestId: string;
  message?: string;
}

// Status codes: 100/300 received or sent, 200 done, 201 sent but the network has
// not answered (ClubKonnect retries for an hour), 4xx refused before charging,
// 5xx cancelled and refunded. Replies with no code that mean no order exists:
const NO_ORDER = /^(INVALID|MISSING|INSUFFICIENT|MINIMUM|MAXIMUM|BELOW|ABOVE|DISABLED|SERVICE_(UNAVAILABLE|DISABLED)|ACCOUNT|LOW_BALANCE)/;

function interpret(json: Json, requestId: string): CkResult {
  const code = Number(json.statuscode);
  const status = String(json.status ?? "");
  const message = String(json.remark ?? json.status ?? "").replace(/_/g, " ").trim().toLowerCase() || undefined;
  if (code === 200 || (status === "ORDER_COMPLETED" && !code)) return { status: "delivered", requestId, message };
  if ((code >= 400 && code < 600) || status === "ORDER_CANCELLED" || status === "ORDER_ERROR") return { status: "failed", requestId, message };
  if (!code && NO_ORDER.test(status)) return { status: "failed", requestId, message };
  // Anything else may still be a live order, so ask again rather than give up.
  return { status: "processing", requestId };
}

export const ckRequestId = (deliveryId: string) => `SD${deliveryId}`;

async function buy(endpoint: string, deliveryId: string, params: Record<string, string | number>): Promise<CkResult> {
  const requestId = ckRequestId(deliveryId);
  try {
    return interpret(await get(endpoint, { ...params, RequestID: requestId }), requestId);
  } catch {
    // Timeout or a garbled answer: ClubKonnect may still have taken it, so ask later.
    return { status: "processing", requestId };
  }
}

/** `phone` in local format with the leading 0. */
export function buyAirtime(deliveryId: string, network: Network, naira: number, phone: string) {
  return buy("APIAirtimeV1.asp", deliveryId, { MobileNetwork: NETWORK_CODES[network], Amount: naira, MobileNumber: phone });
}

export function buyData(deliveryId: string, network: Network, planCode: string, phone: string) {
  return buy("APIDatabundleV1.asp", deliveryId, { MobileNetwork: NETWORK_CODES[network], DataPlan: planCode, MobileNumber: phone });
}

export async function queryPurchase(requestId: string): Promise<CkResult> {
  return interpret(await get("APIQueryV1.asp", { RequestID: requestId }, 20_000), requestId);
}
