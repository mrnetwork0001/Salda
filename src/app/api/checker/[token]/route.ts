import { NextRequest, NextResponse } from "next/server";
import { saveDb, withLock, worldOfChecker } from "@/lib/db";
import { ensureEngine } from "@/lib/engine";
import { checkerApprove, checkerNotYet, markCheckerOpened } from "@/lib/escrow";
import { checkerView } from "@/lib/views";
import { runInWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

/** The checker's view of the job. Sanitized: no preimage, no vendor or checker token. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  ensureEngine();
  const { token } = await params;
  const view = runInWorld(worldOfChecker(token), () => checkerView(token));
  if (!view) return NextResponse.json({ ok: false, error: "This link is not valid" }, { status: 404 });
  return NextResponse.json(view);
}

/**
 * The checker's actions:
 *  - "opened":  they opened the link for a stage (the sender sees it).
 *  - "approve": the work is done. Carries the release key the checker's browser
 *               read from the link's fragment; it is checked against the stage's
 *               hash before anything is settled. Never echoed back.
 *  - "not_yet": the work is not finished. Records a note; nothing is paid or returned.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  ensureEngine();
  const { token } = await params;
  return runInWorld(worldOfChecker(token), () => act(req, token));
}

async function act(req: NextRequest, token: string) {
  if (!checkerView(token)) return NextResponse.json({ ok: false, error: "This link is not valid" }, { status: 404 });
  try {
    const body = (await req.json().catch(() => ({}))) as {
      action?: string;
      milestoneId?: string;
      preimage?: unknown;
      note?: unknown;
    };
    const milestoneId = String(body.milestoneId ?? "");
    await withLock(async () => {
      switch (body.action) {
        case "opened":
          return markCheckerOpened(token, milestoneId);
        case "approve":
          return checkerApprove(token, milestoneId, body.preimage);
        case "not_yet":
          return checkerNotYet(token, milestoneId, body.note);
        default:
          throw new Error("Unknown action");
      }
    });
    saveDb();
  } catch (err) {
    saveDb();
    const error = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ ok: false, error, state: checkerView(token) }, { status: 400 });
  }
  return NextResponse.json({ ok: true, state: checkerView(token) });
}
