// Savings circle (Ajo / Esusu in Nigeria, Arisan in Indonesia) with an all-or-nothing round.
//
// Every contribution is a hold invoice. Nothing reaches the recipient until
// every member has locked in; if the deadline passes first, every hold is
// cancelled and each member gets their money back.
//
// Demo topology: with two end nodes, every member's contribution leaves the
// sender node (Milan or Kuala Lumpur) and the pot lands on the recipient node
// (Lagos or Surabaya), whoever the members are.

import { getDb, saveDb } from "./db";
import { withAction } from "./gateway";
import { worldMoney } from "./money";
import { addReceipt, lockHold, refundHold, releaseHold } from "./payments";
import { nextCircleRecipient, YOU_ID } from "./circle-rotation";
import type { Circle } from "./types";

/** Collection windows: 2 minutes for the demo, then real ones. */
export const CIRCLE_WINDOWS = [120, 300, 3600, 86_400, 259_200];

const contributors = (c: Circle) => c.members.filter((m) => m.id !== c.recipientId);
const memberName = (c: Circle, id: string) => c.members.find((m) => m.id === id)?.name ?? "Member";

export function startRound(windowSec: number): void {
  const circle = getDb().circle;
  if (circle.status === "COLLECTING") throw new Error("This round is still collecting");
  if (!CIRCLE_WINDOWS.includes(windowSec)) throw new Error("Unsupported collection window");
  if (circle.status === "PAID_OUT") {
    // Rotate: the next member in order receives the next pot (never "You"; see circle-rotation.ts).
    circle.recipientId = nextCircleRecipient(circle);
    circle.round += 1;
  } else if (circle.recipientId === YOU_ID) {
    // A round that was set up for "You" before the rotation skipped it.
    circle.recipientId = nextCircleRecipient(circle);
  }
  circle.status = "COLLECTING";
  circle.locks = [];
  circle.deadlineAt = new Date(Date.now() + windowSec * 1000).toISOString();
  saveDb();
}

export async function lockContribution(memberId: string): Promise<void> {
  const circle = getDb().circle;
  if (circle.status !== "COLLECTING") throw new Error("Start a round first");
  if (memberId === circle.recipientId) throw new Error("This member receives the pot this round");
  if (!circle.members.some((m) => m.id === memberId)) throw new Error("Member not found");
  if (circle.locks.some((l) => l.memberId === memberId)) throw new Error("Already locked in");

  await withAction(`Circle · ${memberName(circle, memberId)} locks ${worldMoney().s(circle.contributionEur)}`, async () => {
    const remaining = Math.max(60, Math.ceil((Date.parse(circle.deadlineAt!) - Date.now()) / 1000));
    // Only the sender's own seat comes out of their wallet. The other seats are
    // demo members, paid from Salda's demo funds on the same channel.
    const hold = await lockHold(
      circle.contributionEur,
      `Salda circle: ${circle.name} round ${circle.round}`,
      remaining,
      undefined,
      { chargeWallet: memberId === YOU_ID }
    );
    circle.locks.push({ memberId, paymentHash: hold.paymentHash, status: "LOCKED" });
  });
  await payOutIfComplete();
}

/** Release every hold once all contributors are locked in. Safe to call again after a partial failure. */
export async function payOutIfComplete(): Promise<void> {
  const circle = getDb().circle;
  if (circle.status !== "COLLECTING") return;
  const everyone = contributors(circle);
  if (!everyone.every((m) => circle.locks.some((l) => l.memberId === m.id))) return;

  const recipient = memberName(circle, circle.recipientId);
  const potEur = circle.contributionEur * everyone.length;
  await withAction(`Circle payout · ${worldMoney().s(potEur)} to ${recipient}`, async () => {
    const startedAt = new Date().toISOString();
    for (const lock of circle.locks) {
      if (lock.status !== "LOCKED") continue;
      const released = await releaseHold(lock.paymentHash);
      const receipt = addReceipt({
        kind: "circle",
        title: `${circle.name}, round ${circle.round}: ${
          lock.memberId === YOU_ID ? "Your" : `${memberName(circle, lock.memberId)}'s`
        } contribution`,
        counterparty: recipient,
        amountEur: circle.contributionEur,
        paymentHash: lock.paymentHash,
        preimage: released.preimage,
        feeUnits: released.feeUnits,
        latencyMs: released.latencyMs,
        startedAt,
        circleId: circle.id,
        fromYou: lock.memberId === YOU_ID,
      });
      lock.status = "RELEASED";
      lock.receiptId = receipt.id;
    }
    circle.status = "PAID_OUT";
    circle.history.unshift({
      round: circle.round,
      recipient,
      potEur,
      outcome: "PAID_OUT",
      closedAt: new Date().toISOString(),
    });
  });
}

export async function cancelRound(reason: "deadline" | "cancelled"): Promise<void> {
  const circle = getDb().circle;
  if (circle.status !== "COLLECTING") throw new Error("There is no round to cancel");
  const title = reason === "deadline" ? "Circle · deadline passed, refund everyone" : "Circle · round cancelled, refund everyone";
  await withAction(title, async () => {
    for (const lock of circle.locks) {
      if (lock.status !== "LOCKED") continue;
      await refundHold(lock.paymentHash);
      lock.status = "REFUNDED";
    }
    circle.status = "REFUNDED";
    circle.history.unshift({
      round: circle.round,
      recipient: memberName(circle, circle.recipientId),
      potEur: 0,
      outcome: "REFUNDED",
      closedAt: new Date().toISOString(),
    });
  });
}

export async function sweepCircle(): Promise<void> {
  const circle = getDb().circle;
  if (circle.status !== "COLLECTING" || !circle.deadlineAt) return;
  const complete = contributors(circle).every((m) => circle.locks.some((l) => l.memberId === m.id));
  if (complete) {
    await payOutIfComplete().catch(() => undefined);
  } else if (Date.parse(circle.deadlineAt) <= Date.now()) {
    await cancelRound("deadline").catch(() => undefined);
  }
}
