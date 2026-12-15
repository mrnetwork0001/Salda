// Cash-out to an Indonesian bank account or e-wallet through Xendit payouts.
//
// Test mode when the secret key starts with xnd_development_: Xendit simulates the
// payout (any account number succeeds; 98018521, 123456, 999999 and 121212 fail
// on purpose). Needs XENDIT_SECRET_KEY.
//
// Server only.

import { callJson, digits, ProviderError } from "./common";

export { ID_CHANNELS } from "../banks";

const BASE = "https://api.xendit.co";

export function xenditConfigured(): boolean {
  return !!process.env.XENDIT_SECRET_KEY;
}

export const xenditTestMode = () => (process.env.XENDIT_SECRET_KEY ?? "").startsWith("xnd_development_");


const auth = () => ({ Authorization: `Basic ${Buffer.from(`${process.env.XENDIT_SECRET_KEY}:`).toString("base64")}` });

export interface PayoutResult {
  reference: string;
  payoutId: string;
  status: "processing" | "delivered" | "failed";
  detail?: string;
}

export async function sendIdPayout(input: {
  channel: string;
  account: string;
  holder: string;
  amount: number;
  id: string;
  description: string;
}): Promise<PayoutResult> {
  const account = digits(input.account);
  if (account.length < 6 || account.length > 20) throw new ProviderError("That account number does not look right");
  if (!input.holder.trim()) throw new ProviderError("Add the account holder's name");
  const reference = `salda_${input.id}`;
  const res = await callJson<{ id: string; status: string; failure_code?: string }>(`${BASE}/v2/payouts`, {
    headers: { ...auth(), "Idempotency-key": reference },
    body: {
      reference_id: reference,
      channel_code: input.channel,
      channel_properties: { account_holder_name: input.holder.trim(), account_number: account },
      amount: Math.round(input.amount),
      currency: "IDR",
      description: input.description.slice(0, 100),
    },
  });
  return { reference, payoutId: res.id, status: mapStatus(res.status), detail: res.failure_code };
}

export async function idPayoutStatus(payoutId: string): Promise<PayoutResult> {
  const res = await callJson<{ id: string; reference_id: string; status: string; failure_code?: string }>(`${BASE}/v2/payouts/${payoutId}`, {
    headers: auth(),
  });
  return { reference: res.reference_id, payoutId: res.id, status: mapStatus(res.status), detail: res.failure_code };
}

function mapStatus(s: string): PayoutResult["status"] {
  const v = s.toUpperCase();
  if (v === "SUCCEEDED" || v === "COMPLETED") return "delivered";
  if (v === "FAILED" || v === "CANCELLED" || v === "REVERSED" || v === "EXPIRED") return "failed";
  return "processing";
}
