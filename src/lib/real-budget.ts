// The cap on real top-ups. Salda's payments run on testnet and every visitor has
// a test allowance, but ClubKonnect airtime and data spend real naira, so they are
// limited per send and per day across all visitors. Anything outside the limits
// runs in a provider's test mode instead, and says so.
//
// SALDA_REAL_TOPUP_MAX_NGN   largest real top-up (default ₦1,000)
// SALDA_REAL_TOPUP_DAY_NGN   real top-ups per UTC day, all visitors (default ₦2,000)
// SALDA_REAL_TOPUPS=off      never spend real money
//
// One shared ledger file, outside any wallet's data. Server only.

import fs from "fs";
import path from "path";
import { dataDir } from "./world";

interface Entry {
  id: string;
  naira: number;
  at: string;
  /** Set when the purchase failed and ClubKonnect kept nothing. */
  released?: boolean;
}

const file = () => path.join(dataDir(), "real-topups.json");

function read(): Entry[] {
  try {
    return JSON.parse(fs.readFileSync(file(), "utf8")) as Entry[];
  } catch {
    return [];
  }
}

function write(list: Entry[]): void {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  // Keep a month of history.
  const cutoff = Date.now() - 31 * 86_400_000;
  fs.writeFileSync(file(), JSON.stringify(list.filter((e) => Date.parse(e.at) > cutoff), null, 1));
}

export function realLimits(): { enabled: boolean; perSend: number; perDay: number } {
  return {
    enabled: process.env.SALDA_REAL_TOPUPS !== "off",
    perSend: Number(process.env.SALDA_REAL_TOPUP_MAX_NGN) || 1000,
    perDay: Number(process.env.SALDA_REAL_TOPUP_DAY_NGN) || 2000,
  };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Naira of real top-ups still available today. */
export function realLeftToday(): number {
  const { enabled, perDay } = realLimits();
  if (!enabled) return 0;
  const used = read()
    .filter((e) => !e.released && e.at.slice(0, 10) === today())
    .reduce((s, e) => s + e.naira, 0);
  return Math.max(0, perDay - used);
}

/** Why a real top-up of this size cannot happen, or null when it can. */
export function realRefusal(naira: number): string | null {
  const { enabled, perSend } = realLimits();
  if (!enabled) return "Real top-ups are switched off on this server";
  if (naira > perSend) return `Above the ₦${perSend.toLocaleString("en-NG")} limit for real top-ups in this demo`;
  if (naira > realLeftToday()) return "Today's budget for real top-ups in this demo is used up";
  return null;
}

/** Hold budget for a real top-up. False when it does not fit. */
export function reserveReal(id: string, naira: number): boolean {
  if (realRefusal(naira)) return false;
  write([...read(), { id, naira, at: new Date().toISOString() }]);
  return true;
}

/** Give the budget back after a purchase that failed. */
export function releaseReal(id: string): void {
  const list = read();
  const e = list.find((x) => x.id === id);
  if (e && !e.released) {
    e.released = true;
    write(list);
  }
}
