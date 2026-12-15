// Prepaid electricity tokens, and airtime in test mode, in Nigeria through VTpass.
//
// Sandbox by default (VTPASS_ENV=live for production). In the sandbox, meter
// 1111111111111 succeeds and returns a test token, and airtime always goes to
// VTpass's test number 08011111111, as VTpass documents. Needs VTPASS_API_KEY and
// VTPASS_SECRET_KEY (POST calls).
//
// Server only.

import type { Network } from "../ng-networks";
import { callJson, digits, ProviderError } from "./common";

const live = () => process.env.VTPASS_ENV === "live";
const base = () => (live() ? "https://vtpass.com/api" : "https://sandbox.vtpass.com/api");

export function vtpassConfigured(): boolean {
  return !!(process.env.VTPASS_API_KEY && process.env.VTPASS_SECRET_KEY);
}

export const vtpassTestMode = () => !live();

/** The sandbox's documented meter that succeeds. */
export const VTPASS_TEST_METER = "1111111111111";

const headers = () => ({ "api-key": process.env.VTPASS_API_KEY!, "secret-key": process.env.VTPASS_SECRET_KEY! });
const serviceID = () => process.env.VTPASS_ELECTRICITY_SERVICE || "ikeja-electric";

/** The sandbox's documented phone number that succeeds. */
export const VTPASS_TEST_PHONE = "08011111111";

/** VTpass request ids start with the date and time in Lagos (YYYYMMDDHHmm). */
function requestId(id: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return `${p("year")}${p("month")}${p("day")}${p("hour")}${p("minute")}${id.replace(/[^a-z0-9]/gi, "").slice(0, 12)}`;
}

interface PayResponse {
  code: string;
  response_description?: string;
  requestId?: string;
  purchased_code?: string;
  token?: string;
  units?: string;
  content?: { transactions?: { transactionId?: string; status?: string; product_name?: string } };
}

export interface TokenResult {
  reference: string;
  token?: string;
  units?: string;
  customer?: string;
  status: "delivered" | "processing";
}

/** Buy a prepaid electricity token for `amount` naira. */
export async function buyElectricity(input: { meter: string; amount: number; id: string }): Promise<TokenResult> {
  const meter = digits(input.meter);
  if (meter.length < 11 || meter.length > 13) throw new ProviderError("A prepaid meter number has 11 to 13 digits");
  const verify = await callJson<{ code: string; content?: { Customer_Name?: string; WrongBillersCode?: boolean; error?: string } }>(
    `${base()}/merchant-verify`,
    { headers: headers(), body: { billersCode: meter, serviceID: serviceID(), type: "prepaid" } }
  );
  if (verify.content?.WrongBillersCode || verify.content?.error) {
    throw new ProviderError(`The electricity company did not recognise this meter${vtpassTestMode() ? ` (in test mode only ${VTPASS_TEST_METER} works)` : ""}`);
  }
  const res = await callJson<PayResponse>(`${base()}/pay`, {
    headers: headers(),
    body: {
      request_id: requestId(input.id),
      serviceID: serviceID(),
      billersCode: meter,
      variation_code: "prepaid",
      amount: Math.round(input.amount),
      phone: process.env.VTPASS_NOTIFY_PHONE || "08011111111",
    },
  });
  if (res.code !== "000" && res.code !== "099") {
    throw new ProviderError(`The electricity company refused it: ${res.response_description ?? `code ${res.code}`}`);
  }
  const raw = res.purchased_code || res.token || "";
  const token = raw.replace(/^Token\s*:\s*/i, "").trim() || undefined;
  return {
    reference: res.requestId || res.content?.transactions?.transactionId || "",
    token,
    units: res.units,
    customer: verify.content?.Customer_Name,
    status: res.content?.transactions?.status === "delivered" || token ? "delivered" : "processing",
  };
}

/** Airtime through VTpass. In the sandbox it always goes to the test number, so nothing real is sent. */
export async function buyAirtimeVt(input: { network: Network; phone: string; amount: number; id: string }): Promise<{
  reference: string;
  status: "delivered" | "processing";
}> {
  const res = await callJson<PayResponse>(`${base()}/pay`, {
    headers: headers(),
    body: {
      request_id: requestId(input.id),
      serviceID: input.network,
      amount: Math.round(input.amount),
      phone: vtpassTestMode() ? VTPASS_TEST_PHONE : input.phone,
    },
  });
  if (res.code !== "000" && res.code !== "099") {
    throw new ProviderError(`The network refused it: ${res.response_description ?? `code ${res.code}`}`);
  }
  return {
    reference: res.requestId || "",
    status: res.content?.transactions?.status === "delivered" ? "delivered" : "processing",
  };
}

/** Ask VTpass again about a purchase that was still processing. */
export async function requeryVt(requestIdValue: string): Promise<{ status: "delivered" | "processing" | "failed"; detail?: string }> {
  const res = await callJson<PayResponse>(`${base()}/requery`, { headers: headers(), body: { request_id: requestIdValue } });
  const st = res.content?.transactions?.status;
  if (st === "delivered") return { status: "delivered" };
  if (st === "failed" || st === "reversed") return { status: "failed", detail: res.response_description };
  return { status: "processing" };
}
