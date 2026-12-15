// Guest wallets: every visitor's own balance of test money.
//
// All payments still move over Salda's real Fiber channel. On top of it, each
// guest wallet (one per browser) starts with an allowance and is charged for
// what it pays and what it sets aside, so one visitor cannot spend another's
// money, and every visitor sees a clean wallet of their own. A payment must fit
// both the wallet and the channel.
//
// Server only.

import { getDb, type Db } from "./db";
import { YOU_ID } from "./circle-rotation";
import { getCorridor, round6 } from "./corridors";
import type { Receipt } from "./types";
import { currentCorridor, currentWallet, walletProfile } from "./world";

/**
 * Test money each guest wallet starts with, in internal euros (€300, or about
 * RM1,440 in the Malaysia → Indonesia corridor). SALDA_GUEST_ALLOWANCE_EUR
 * changes it.
 */
export function guestAllowanceEur(): number {
  const v = Number(process.env.SALDA_GUEST_ALLOWANCE_EUR);
  return v > 0 ? v : 300;
}

/** Whether this receipt was paid out of the wallet whose world holds it. */
export function paidByWallet(r: Receipt): boolean {
  // The sender's own wallet paid it, with their own money.
  if (r.ownWallet) return false;
  if (r.kind !== "circle") return true;
  // Circle contributions: only the sender's own seat is charged to this wallet.
  // Older receipts carry no flag; their titles say "Your contribution".
  return r.fromYou ?? /: Your contribution$/.test(r.title);
}

export interface WalletLedger {
  allowanceEur: number;
  spentEur: number;
  lockedEur: number;
  availableEur: number;
}

/** The current wallet's money in this world. */
export function ledger(db: Db = getDb()): WalletLedger {
  const allowanceEur = guestAllowanceEur();
  const spentEur = db.receipts.filter(paidByWallet).reduce((sum, r) => sum + r.amountEur, 0);
  let lockedEur = 0;
  for (const p of db.projects) {
    for (const m of p.milestones) {
      // A stage set aside from the sender's own wallet is their own money, not the guest allowance.
      if ((m.status === "LOCKED" || m.status === "PROOF_SUBMITTED") && !m.ownWallet) lockedEur += m.amountEur;
    }
  }
  if (db.circle.status === "COLLECTING") {
    for (const l of db.circle.locks) {
      if (l.status === "LOCKED" && l.memberId === YOU_ID) lockedEur += db.circle.contributionEur;
    }
  }
  return {
    allowanceEur,
    spentEur: round6(spentEur),
    lockedEur: round6(lockedEur),
    availableEur: round6(Math.max(0, allowanceEur - spentEur - lockedEur)),
  };
}

/** What the sender's app shows about the guest wallet, or null outside one. */
export function walletView(): { publicId: string; allowanceEur: number; spentEur: number; lockedEur: number } | null {
  const wallet = currentWallet();
  if (!wallet) return null;
  const { allowanceEur, spentEur, lockedEur } = ledger();
  return { publicId: walletProfile(wallet).publicId, allowanceEur, spentEur, lockedEur };
}

/**
 * Refuse, in the sender's own currency, a payment the guest wallet cannot
 * cover. Outside a guest wallet only the channel limits payments.
 */
export function assertWalletCovers(amountEur: number): void {
  if (!currentWallet()) return;
  const { availableEur } = ledger();
  if (amountEur > availableEur + 1e-9) {
    const c = getCorridor(currentCorridor());
    const left = Math.max(0, availableEur) * c.sender.perEur;
    const shown = `${c.sender.currency.symbol}${left.toFixed(2)}`;
    throw new Error(`Not enough in your wallet. You have ${shown} left to send, so nothing was sent.`);
  }
}
