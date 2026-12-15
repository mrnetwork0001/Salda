// Airtime and data top-ups in Nigeria and Indonesia through Reloadly.
//
// Sandbox by default (RELOADLY_ENV=live for production): the sandbox account has
// test credit and, per Reloadly, "nothing here touches real money or sends a real
// top-up". Needs RELOADLY_CLIENT_ID and RELOADLY_CLIENT_SECRET.
//
// Server only.

import { callJson, digits, ProviderError } from "./common";

const live = () => process.env.RELOADLY_ENV === "live";
const audience = () => (live() ? "https://topups.reloadly.com" : "https://topups-sandbox.reloadly.com");
const ACCEPT = "application/com.reloadly.topups-v1+json";

export function reloadlyConfigured(): boolean {
  return !!(process.env.RELOADLY_CLIENT_ID && process.env.RELOADLY_CLIENT_SECRET);
}

export const reloadlyTestMode = () => !live();

const g = globalThis as unknown as { __saldaReloadlyToken?: { token: string; until: number; audience: string } };

async function token(): Promise<string> {
  const cached = g.__saldaReloadlyToken;
  if (cached && cached.audience === audience() && cached.until > Date.now() + 60_000) return cached.token;
  const res = await callJson<{ access_token: string; expires_in: number }>("https://auth.reloadly.com/oauth/token", {
    body: {
      client_id: process.env.RELOADLY_CLIENT_ID,
      client_secret: process.env.RELOADLY_CLIENT_SECRET,
      grant_type: "client_credentials",
      audience: audience(),
    },
  });
  g.__saldaReloadlyToken = { token: res.access_token, until: Date.now() + res.expires_in * 1000, audience: audience() };
  return res.access_token;
}

/** Local number as Reloadly expects it: national digits for the country. */
function nationalNumber(phone: string, country: "NG" | "ID"): string {
  let d = digits(phone);
  const cc = country === "NG" ? "234" : "62";
  if (d.startsWith(cc)) d = "0" + d.slice(cc.length);
  return d;
}

export interface TopupResult {
  reference: string;
  operator: string;
  delivered: string;
  status: string;
}

/** Top up a Nigerian or Indonesian phone with `amount` in local currency (naira or rupiah). */
export async function topUp(input: { phone: string; country: "NG" | "ID"; amount: number; id: string }): Promise<TopupResult> {
  const number = nationalNumber(input.phone, input.country);
  if (number.length < 10 || number.length > 13) throw new ProviderError("That phone number does not look right");
  const headers = { Authorization: `Bearer ${await token()}`, Accept: ACCEPT };
  const operator = await callJson<{ operatorId?: number; id?: number; name: string }>(
    `${audience()}/operators/auto-detect/phone/${number}/countries/${input.country}?suggestedAmountsMap=false`,
    { headers }
  );
  const operatorId = operator.operatorId ?? operator.id;
  if (!operatorId) throw new ProviderError("Could not tell which mobile network this number is on");
  const res = await callJson<{
    transactionId: number;
    status: string;
    deliveredAmount: number;
    deliveredAmountCurrencyCode: string;
    operatorName?: string;
  }>(`${audience()}/topups`, {
    headers,
    body: {
      operatorId,
      amount: input.amount,
      useLocalAmount: true,
      customIdentifier: `salda-${input.id}`,
      recipientPhone: { countryCode: input.country, number },
    },
  });
  return {
    reference: String(res.transactionId),
    operator: res.operatorName ?? operator.name,
    delivered: `${res.deliveredAmount} ${res.deliveredAmountCurrencyCode}`,
    status: res.status,
  };
}
