import { NextRequest, NextResponse } from "next/server";
import { attemptEarlyClaim, ClaimCooldownError } from "@/lib/claim-attempt";
import { withLock, worldOfVendor } from "@/lib/db";
import { ensureEngine } from "@/lib/engine";
import { vendorView } from "@/lib/views";
import { runInWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

/**
 * The vendor tries to take a set-aside stage before the customer approves.
 * Their node is asked to settle with a random key and refuses. The response
 * carries the node's answer and the hash of the random key, never a preimage.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  ensureEngine();
  const { token } = await params;
  return runInWorld(worldOfVendor(token), () => claim(req, token));
}

async function claim(req: NextRequest, token: string) {
  if (!vendorView(token)) return NextResponse.json({ ok: false, error: "This link is not valid" }, { status: 404 });
  try {
    const body = (await req.json().catch(() => ({}))) as { milestoneId?: string };
    const attempt = await withLock(() => attemptEarlyClaim(token, String(body.milestoneId)));
    return NextResponse.json({ ok: true, attempt, state: vendorView(token) });
  } catch (err) {
    if (err instanceof ClaimCooldownError) {
      return NextResponse.json({ ok: false, error: err.message, retryInMs: err.retryInMs }, { status: 429 });
    }
    const error = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ ok: false, error }, { status: 400 });
  }
}
