import { NextRequest, NextResponse } from "next/server";
import { isCorridorId, type CorridorId } from "@/lib/corridors";
import { saveDb, withLock } from "@/lib/db";
import { ensureEngine } from "@/lib/engine";
import { currentRateInfo, getMode, recipientPerEur } from "@/lib/money";
import { createRequest, requestView } from "@/lib/requests";
import { activeCorridor, runInWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

/** The asking page names its corridor (?corridor=my-id); otherwise the app's current one. */
function corridorFrom(v: unknown): CorridorId {
  return isCorridorId(v) ? v : activeCorridor();
}

/** What the asking page needs before anything is created: the mode, the corridor and the indicative rate. */
export async function GET(req: NextRequest) {
  ensureEngine();
  const corridor = corridorFrom(req.nextUrl.searchParams.get("corridor"));
  return runInWorld(corridor, () =>
    NextResponse.json({ mode: getMode(), corridor, eurNgn: recipientPerEur(), rate: currentRateInfo(), now: Date.now() })
  );
}

/** A family member asks for money. Returns the public view plus a token only the asker keeps. */
export async function POST(req: NextRequest) {
  ensureEngine();
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    // Handled below as a request with no fields.
  }
  return runInWorld(corridorFrom(body.corridor), async () => {
    try {
      const { request, manageToken } = await withLock(() =>
        createRequest({
          from: body.from,
          purpose: body.purpose,
          note: body.note,
          amountNgn: body.amountNgn,
          ttlSec: body.ttlSec,
        })
      );
      return NextResponse.json({ ok: true, manageToken, view: requestView(request.id) });
    } catch (err) {
      saveDb();
      const error = err instanceof Error ? err.message : "Unexpected error";
      return NextResponse.json({ ok: false, error }, { status: 400 });
    }
  });
}
