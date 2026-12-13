import { NextRequest, NextResponse } from "next/server";
import { cancelRound, lockContribution, startRound } from "@/lib/circle";
import { resetDb, saveDb, withLock } from "@/lib/db";
import { startDrip, stopDrip } from "@/lib/drip";
import { ensureEngine } from "@/lib/engine";
import { createProject, lockMilestone, refundMilestone, releaseMilestone } from "@/lib/escrow";
import { withAction } from "@/lib/gateway";
import { getMode } from "@/lib/money";
import { payInstant } from "@/lib/payments";
import { senderView } from "@/lib/views";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  ensureEngine();
  const view = await senderView(req.nextUrl.searchParams.get("inspector") === "1");
  return NextResponse.json(view);
}

const text = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v.trim() : fallback);

export async function POST(req: NextRequest) {
  ensureEngine();
  let result: unknown;
  try {
    const body = (await req.json()) as Record<string, unknown>;
    result = await withLock(async () => {
      switch (body.type) {
        case "send": {
          const amountEur = Number(body.amountEur);
          if (!(amountEur >= 0.5 && amountEur <= 500)) throw new Error("Amount must be between €0.50 and €500");
          const recipient = text(body.recipient, "Recipient").slice(0, 60);
          const category = text(body.category, "Family support").slice(0, 40);
          const receipt = await withAction(`Send €${amountEur} · ${category}`, () =>
            payInstant({ kind: "direct", title: category, counterparty: recipient, amountEur })
          );
          return { receiptId: receipt.id };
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
          });
          return { projectId: project.id };
        }
        case "lock_milestone":
          return lockMilestone(String(body.projectId), String(body.milestoneId));
        case "release_milestone":
          return releaseMilestone(String(body.projectId), String(body.milestoneId));
        case "refund_milestone":
          return refundMilestone(String(body.projectId), String(body.milestoneId), "cancelled");

        case "start_drip":
          return startDrip({
            recipient: text(body.recipient, "Family"),
            amountEur: Number(body.amountEur),
            days: Number(body.days) || 30,
            intervalMs: Number(body.intervalMs) || 2000,
          });
        case "stop_drip":
          return stopDrip(String(body.id));

        case "circle_start":
          return startRound(Number(body.windowSec) || 300);
        case "circle_lock":
          return lockContribution(String(body.memberId));
        case "circle_cancel":
          return cancelRound("cancelled");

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
    return NextResponse.json({ ok: false, error, state: await senderView(true) }, { status: 400 });
  }
  return NextResponse.json({ ok: true, result: result ?? null, state: await senderView(true) });
}
