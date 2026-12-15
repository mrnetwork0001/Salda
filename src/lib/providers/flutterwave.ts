// Cash-out to a Nigerian bank account through Flutterwave (v3 transfers).
//
// Test mode when the secret key starts with FLWSECK_TEST: only Flutterwave's test
// accounts resolve (Access Bank 044, 0690000031 to 0690000041), and a reference
// ending _PMCKDU_1 makes the test transfer settle as successful after a minute.
// Needs FLW_SECRET_KEY.
//
// Server only.

import { callJson, digits, ProviderError } from "./common";

export { NG_BANKS } from "../banks";

const BASE = "https://api.flutterwave.com/v3";

export function flutterwaveConfigured(): boolean {
  return !!process.env.FLW_SECRET_KEY;
}

export const flutterwaveTestMode = () => (process.env.FLW_SECRET_KEY ?? "").includes("_TEST");

/** A test account Flutterwave resolves in test mode. */
export const FLW_TEST_ACCOUNT = { bank: "044", account: "0690000031" };


const auth = () => ({ Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` });

/** The name on a Nigerian bank account, as the bank reports it. */
export async function resolveNgAccount(bank: string, account: string): Promise<string> {
  const res = await callJson<{ status: string; data?: { account_name?: string } }>(`${BASE}/accounts/resolve`, {
    headers: auth(),
    body: { account_number: digits(account), account_bank: bank },
  });
  if (!res.data?.account_name) throw new ProviderError("The bank did not recognise this account");
  return res.data.account_name;
}

export interface TransferResult {
  reference: string;
  transferId: string;
  accountName?: string;
  status: "processing" | "delivered" | "failed";
  detail?: string;
}

export async function sendNgBankTransfer(input: { bank: string; account: string; amount: number; id: string; narration: string }): Promise<TransferResult> {
  const account = digits(input.account);
  if (account.length !== 10) throw new ProviderError("A Nigerian account number has 10 digits");
  const accountName = await resolveNgAccount(input.bank, account).catch((err) => {
    throw err instanceof ProviderError ? err : new ProviderError("Could not check the account name");
  });
  // In test mode, ask Flutterwave to settle the mock transfer as successful after one minute.
  const reference = `salda_${input.id}${flutterwaveTestMode() ? "_PMCKDU_1" : ""}`;
  const res = await callJson<{ status: string; message?: string; data?: { id: number; status: string; full_name?: string } }>(`${BASE}/transfers`, {
    headers: auth(),
    body: {
      account_bank: input.bank,
      account_number: account,
      amount: Math.round(input.amount),
      currency: "NGN",
      debit_currency: "NGN",
      narration: input.narration.slice(0, 80),
      reference,
    },
  });
  if (!res.data?.id) throw new ProviderError(res.message || "Flutterwave did not accept the transfer");
  return { reference, transferId: String(res.data.id), accountName: res.data.full_name || accountName, status: mapStatus(res.data.status) };
}

export async function ngTransferStatus(transferId: string): Promise<TransferResult> {
  const res = await callJson<{ data?: { id: number; status: string; reference: string; complete_message?: string; full_name?: string } }>(
    `${BASE}/transfers/${transferId}`,
    { headers: auth() }
  );
  const d = res.data;
  if (!d) throw new ProviderError("Flutterwave did not return the transfer", true);
  return { reference: d.reference, transferId: String(d.id), accountName: d.full_name, status: mapStatus(d.status), detail: d.complete_message };
}

function mapStatus(s: string): TransferResult["status"] {
  const v = s.toUpperCase();
  if (v === "SUCCESSFUL") return "delivered";
  if (v === "FAILED") return "failed";
  return "processing";
}
