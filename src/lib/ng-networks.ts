// Nigerian mobile networks by number prefix, shared by the send screen (to show
// the network as you type) and the server (to route airtime and data).
// Ported from Ponte. Ported numbers keep their old prefix, so this is a best
// guess; a mismatch fails at the provider and the delivery says so.

export type Network = "mtn" | "airtel" | "glo" | "etisalat";

export const NETWORK_NAMES: Record<Network, string> = { mtn: "MTN", airtel: "Airtel", glo: "Glo", etisalat: "9mobile" };

const PREFIXES: [string, Network][] = [
  ["7025", "mtn"], ["7026", "mtn"], ["703", "mtn"], ["704", "mtn"], ["706", "mtn"], ["803", "mtn"], ["806", "mtn"],
  ["810", "mtn"], ["813", "mtn"], ["814", "mtn"], ["816", "mtn"], ["903", "mtn"], ["906", "mtn"], ["913", "mtn"],
  ["916", "mtn"],
  ["701", "airtel"], ["708", "airtel"], ["802", "airtel"], ["808", "airtel"], ["812", "airtel"], ["901", "airtel"],
  ["902", "airtel"], ["904", "airtel"], ["907", "airtel"], ["911", "airtel"], ["912", "airtel"],
  ["705", "glo"], ["805", "glo"], ["807", "glo"], ["811", "glo"], ["815", "glo"], ["905", "glo"], ["915", "glo"],
  ["809", "etisalat"], ["817", "etisalat"], ["818", "etisalat"], ["908", "etisalat"], ["909", "etisalat"],
];

/** The 10-digit national number from "0803…", "+234 803…" or "234803…", or null. */
export function ngNational(phone: string): string | null {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("234")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  return /^[789]\d{9}$/.test(d) ? d : null;
}

/** Local format with the leading 0, as Nigerian providers expect it. */
export function ngLocal(phone: string): string | null {
  const n = ngNational(phone);
  return n ? `0${n}` : null;
}

export function detectNetwork(phone: string): Network | null {
  const n = ngNational(phone);
  return n ? (PREFIXES.find(([prefix]) => n.startsWith(prefix))?.[1] ?? null) : null;
}

export const isNetwork = (v: unknown): v is Network => typeof v === "string" && v in NETWORK_NAMES;

/** ClubKonnect refuses airtime under ₦100. */
export const AIRTIME_MIN_NGN = 100;
