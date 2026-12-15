import { NextRequest, NextResponse } from "next/server";
import { cancelRound, lockContribution, startRound } from "@/lib/circle";
import { resetDb, saveDb, withLock } from "@/lib/db";
import { checkDeliveryRequest, deliveryKindOf, queueDelivery } from "@/lib/deliveries";
import { startDrip, stopDrip } from "@/lib/drip";
import { ensureEngine } from "@/lib/engine";
import { deviceHashOf } from "@/lib/device";
import {
  assertJobOwner,
  confirmOwnLock,
  createProject,
  lockMilestone,
  markCheckerAsked,
  prepareOwnLock,
  refundMilestone,
  releaseMilestone,
  removeChecker,
  setChecker,
} from "@/lib/escrow";
import { withAction } from "@/lib/gateway";
import { checkSendAmount, getMode, recipientPerEur, worldMoney } from "@/lib/money";
import { confirmOwnSend, prepareOwnSend } from "@/lib/own-sends";
import { payInstant } from "@/lib/payments";
import { senderView } from "@/lib/views";
import { walletOf } from "@/lib/wallet-auth";
import { runAsWallet, setActiveCorridor } from "@/lib/world";

export const dynamic = "force-dynamic";

// The demo has no sign-in. Each browser is a guest wallet of its own (keyed by
// the hash of its device secret), with its own balance of test money, payments,
// jobs, circle and requests: every request below runs in that wallet's world.
// Protected jobs are also bound to the device that created them: only it can
// set stages aside, cancel them, change the checker or read the builder's and
// checker's link tokens.

const withInspector = (req: NextRequest) => req.nextUrl.searchParams.get("inspector") === "1";

export async function GET(req: NextRequest) {
  ensureEngine();
  return runAsWallet(walletOf(req), async () => {
    const view = await senderView(withInspector(req), deviceHashOf(req));
    return NextResponse.json(view);
  });
}

const text = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim() : fallback);

export async function POST(req: NextRequest) {
  ensureEngine();
  return runAsWallet(walletOf(req), () => handlePost(req));
}

async function handlePost(req: NextRequest) {
  const device = deviceHashOf(req);
  const owner = (projectId: unknown) => assertJobOwner(String(projectId), device);
  let result: unknown;
  try {
    const body = (await req.json()) as Record<string, unknown>;
    result = await withLock(async () => {
      switch (body.type) {
        case "send": {
          const m = worldMoney();
          const amountEur = checkSendAmount(Number(body.amountEur), m.corridor.send.min, m.corridor.send.max, "The amount");
          const recipient = text(body.recipient, m.corridor.people.mum).slice(0, 60);
          const category = text(body.category, "Family support").slice(0, 40);
          // Airtime, electricity and bank account payments carry what to deliver; checked before any money moves.
          const kind = deliveryKindOf(category, body.deliver);
          const deliver = kind ? await checkDeliveryRequest(body.deliver, kind, amountEur * recipientPerEur()) : null;
          const receipt = await withAction(`Send ${m.s(amountEur)} · ${category}`, () =>
            payInstant({ kind: "direct", title: category, counterparty: recipient, amountEur })
          );
          const delivery = deliver ? queueDelivery(receipt, deliver) : null;
          return { receiptId: receipt.id, deliveryId: delivery?.id };
        }

        // The same send, paid from the sender's own wallet (keys in their browser).
        // Salda makes the invoice; the browser pays it; Salda confirms it with the recipient's node.
        case "own_send_prepare": {
          const m = worldMoney();
          const amountEur = checkSendAmount(Number(body.amountEur), m.corridor.send.min, m.corridor.send.max, "The amount");
          const recipient = text(body.recipient, m.corridor.people.mum).slice(0, 60);
          const category = text(body.category, "Family support").slice(0, 40);
          const kind = deliveryKindOf(category, body.deliver);
          const deliver = kind ? await checkDeliveryRequest(body.deliver, kind, amountEur * recipientPerEur()) : null;
          return withAction(`Send ${m.s(amountEur)} · ${category} · from your own wallet`, () =>
            prepareOwnSend({ amountEur, title: category, counterparty: recipient, deliver })
          );
        }
        case "own_send_confirm": {
          const { receipt, deliver } = await confirmOwnSend(String(body.id), { feeUnits: body.feeUnits, latencyMs: body.latencyMs });
          const delivery = deliver ? queueDelivery(receipt, deliver) : null;
          return { receiptId: receipt.id, deliveryId: delivery?.id };
        }

        case "create_project": {
          const stages = Array.isArray(body.stages) ? body.stages : [];
          const project = createProject({
            title: text(body.title, ""),
            vendor: text(body.vendor, ""),
            windowSec: Number(body.windowSec),
            stages: stages.map((s: { title?: unknown; amountEur?: unknown }) => ({
              title: text(s.title, "Stage"),
              amountEur: Number(s.amountEur),
            })),
            checker: body.checker && typeof body.checker === "object" ? (body.checker as Record<string, unknown>) : null,
          }, device);
          return { projectId: project.id };
        }
        case "lock_milestone":
          owner(body.projectId);
          // Only the hash of the sender's release key; the key stays on their device.
          return lockMilestone(String(body.projectId), String(body.milestoneId), body.paymentHash);
        // The same set-aside, paid from the sender's own wallet: Salda makes the hold
        // invoice for the release key's hash, the browser pays it, then confirms.
        case "own_lock_prepare":
          owner(body.projectId);
          return prepareOwnLock(String(body.projectId), String(body.milestoneId), body.paymentHash);
        case "own_lock_confirm":
          owner(body.projectId);
          return confirmOwnLock(String(body.projectId), String(body.milestoneId));
        case "release_milestone":
          // The release key, sent only at the moment of approval. Checked before settling.
          // No device check: the key itself is what pays, from whichever device holds it.
          return releaseMilestone(String(body.projectId), String(body.milestoneId), body.preimage);
        case "refund_milestone":
          owner(body.projectId);
          return refundMilestone(String(body.projectId), String(body.milestoneId), "cancelled");

        // Trusted checker. The checker's link carries the release key in its
        // fragment, built in the sender's browser; none of these see the key.
        case "set_checker":
          owner(body.projectId);
          setChecker(String(body.projectId), { name: body.name, relationship: body.relationship });
          return null;
        case "remove_checker":
          owner(body.projectId);
          return removeChecker(String(body.projectId));
        case "checker_asked":
          owner(body.projectId);
          return markCheckerAsked(String(body.projectId), String(body.milestoneId));

        case "start_drip":
          return startDrip({
            recipient: text(body.recipient, "Family"),
            amountEur: Number(body.amountEur),
            days: Number(body.days) || 30,
            intervalMs: Number(body.intervalMs) || 86_400_000,
          });
        case "stop_drip":
          return stopDrip(String(body.id));

        case "circle_start":
          return startRound(Number(body.windowSec) || 300);
        case "circle_lock":
          return lockContribution(String(body.memberId));
        case "circle_cancel":
          return cancelRound("cancelled");

        // Switch the app to another corridor's demo world (single-user demo).
        // Each corridor keeps its own data file, so nothing is lost by switching.
        case "set_corridor":
          return { corridor: setActiveCorridor(body.corridor) };

        case "reset":
          if (getMode() !== "sim") throw new Error("Reset is only available in simulated mode");
          return resetDb();

        default:
          throw new Error("Unknown action");
      }
    });
    saveDb();
  } catch (err) {
    saveDb();
    const error = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ ok: false, error, state: await senderView(withInspector(req), device) }, { status: 400 });
  }
  return NextResponse.json({ ok: true, result: result ?? null, state: await senderView(withInspector(req), device) });
}
