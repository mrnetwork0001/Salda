// Daily support stream: one small payment per day, each a separate Fiber
// payment with its own receipt. By default a day is a real day; a fast demo
// mode plays a day every few seconds so the whole month can be watched.

import { getDb, newId, saveDb } from "./db";
import { withAction } from "./gateway";
import { checkSendAmount, worldMoney } from "./money";
import { payInstant } from "./payments";
import type { Drip } from "./types";

/** One real day. Any other interval is the fast demo (0.8 to 10 seconds a day). */
export const DAY_MS = 86_400_000;

export function startDrip(input: { recipient: string; amountEur: number; days: number; intervalMs: number }): Drip {
  const db = getDb();
  if (db.drips.some((d) => d.status === "ACTIVE")) throw new Error("A daily support stream is already running");
  const limits = worldMoney().corridor.send;
  const amountEur = checkSendAmount(input.amountEur, limits.dailyMin, limits.dailyMax, "The daily amount");
  if (!(input.days >= 2 && input.days <= 31)) throw new Error("Choose between 2 and 31 days");
  const drip: Drip = {
    id: newId("drip"),
    recipient: input.recipient.trim().slice(0, 60) || "Family",
    amountEur,
    days: Math.round(input.days),
    intervalMs: input.intervalMs === DAY_MS ? DAY_MS : Math.min(Math.max(input.intervalMs, 800), 10_000),
    status: "ACTIVE",
    ticks: [],
    lastTickAt: 0,
    createdAt: new Date().toISOString(),
  };
  db.drips.unshift(drip);
  db.drips = db.drips.slice(0, 5);
  saveDb();
  return drip;
}

export function stopDrip(id: string): void {
  const drip = getDb().drips.find((d) => d.id === id);
  if (drip?.status === "ACTIVE") {
    drip.status = "STOPPED";
    saveDb();
  }
}

/** Send the next day's payment for any stream that is due. */
export async function advanceDrips(): Promise<void> {
  for (const drip of getDb().drips) {
    if (drip.status !== "ACTIVE" || Date.now() - drip.lastTickAt < drip.intervalMs) continue;
    const day = drip.ticks.length + 1;
    drip.lastTickAt = Date.now();
    try {
      const receipt = await withAction(`Daily support · day ${day} of ${drip.days} · ${worldMoney().s(drip.amountEur)}`, () =>
        payInstant({
          kind: "drip",
          title: `Daily support, day ${day} of ${drip.days}`,
          counterparty: drip.recipient,
          amountEur: drip.amountEur,
          dripId: drip.id,
        })
      );
      drip.ticks.push({ day, ok: true, receiptId: receipt.id, latencyMs: receipt.latencyMs });
      if (day >= drip.days) drip.status = "DONE";
    } catch (err) {
      drip.ticks.push({ day, ok: false, error: err instanceof Error ? err.message : String(err) });
      drip.status = "FAILED";
    }
    saveDb();
  }
}
