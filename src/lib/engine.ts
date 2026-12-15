// Background housekeeping: auto-refund expired stages, close circle rounds and
// send due daily-support payments.
//
// On a long-running server a one-second timer drives it. On serverless hosts
// there is no timer, so every API request also nudges it; the open dashboard
// or vendor page polling is enough to keep things moving.

import { sweepCircle } from "./circle";
import { withLock, worldsInUse } from "./db";
import { sweepDeliveries } from "./deliveries";
import { advanceDrips } from "./drip";
import { refreshFx } from "./fx";
import { recycleLiquidity } from "./recycle";
import { sweepExpiredMilestones } from "./escrow";
import { sweepExpiredRequests } from "./requests";
import { currentWorld, runInWorld, worldId, type WorldKey } from "./world";

interface Globals {
  __saldaTimer?: ReturnType<typeof setInterval>;
  __saldaTicking?: boolean;
}
const g = globalThis as unknown as Globals;

export async function tick(): Promise<void> {
  if (g.__saldaTicking) return;
  g.__saldaTicking = true;
  // Exchange rates refresh in the background; this returns at once when they are fresh.
  void refreshFx();
  // Moves demo money back to the sender node once a minute at most; returns at once otherwise.
  void recycleLiquidity();
  try {
    // Every corridor's world keeps running while the app shows another one:
    // its stages still refund themselves and its requests still expire.
    const keys = new Map<string, WorldKey>();
    for (const key of [currentWorld(), ...worldsInUse()]) keys.set(worldId(key), key);
    for (const key of keys.values()) {
      await runInWorld(key, () =>
        withLock(async () => {
          await sweepExpiredMilestones();
          await sweepCircle();
          await advanceDrips();
          await sweepExpiredRequests();
          await sweepDeliveries();
        })
      ).catch(() => undefined);
    }
  } catch {
    // A failed sweep is retried on the next tick.
  } finally {
    g.__saldaTicking = false;
  }
}

let startedHere = false;

export function ensureEngine(): void {
  if (!startedHere) {
    // Replace any timer left behind by a previous hot-reloaded module instance.
    if (g.__saldaTimer) clearInterval(g.__saldaTimer);
    g.__saldaTimer = setInterval(() => void tick(), 1000);
    g.__saldaTimer.unref?.();
    startedHere = true;
  }
  void tick();
}
