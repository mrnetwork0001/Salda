// Background housekeeping: auto-refund expired stages, close circle rounds and
// send due daily-support payments.
//
// On a long-running server a one-second timer drives it. On serverless hosts
// there is no timer, so every API request also nudges it; the open dashboard
// or vendor page polling is enough to keep things moving.

import { sweepCircle } from "./circle";
import { withLock } from "./db";
import { advanceDrips } from "./drip";
import { sweepExpiredMilestones } from "./escrow";

interface Globals {
  __saldaTimer?: ReturnType<typeof setInterval>;
  __saldaTicking?: boolean;
}
const g = globalThis as unknown as Globals;

export async function tick(): Promise<void> {
  if (g.__saldaTicking) return;
  g.__saldaTicking = true;
  try {
    await withLock(async () => {
      await sweepExpiredMilestones();
      await sweepCircle();
      await advanceDrips();
    });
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
