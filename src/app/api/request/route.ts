import { NextRequest, NextResponse } from "next/server";
import { isCorridorId, type CorridorId } from "@/lib/corridors";
import { saveDb, withLock } from "@/lib/db";
import { ensureEngine } from "@/lib/engine";
import { currentRateInfo, getMode, recipientPerEur } from "@/lib/money";
import { createRequest, requestView } from "@/lib/requests";
import { walletOf } from "@/lib/wallet-auth";
import { activeCorridorOf, runInWorld, walletByPublicId } from "@/lib/world";

export const dynamic = "force-dynamic";

/**
 * Whose wallet the request goes to: the sender named in the link (?to=<public
 * id>), or, with no "to", the wallet of the browser asking (a sender trying
 * the page on their own device). Undefined when the link names no wallet that exists.
 */
function targetWallet(req: NextRequest, to: unknown): string | null | undefined {
  if (typeof to === "string" && to) return walletByPublicId(to) ?? undefined;
  return walletOf(req);
}

/** The asking page names its corridor (?corridor=my-id); otherwise the one the sender's app is showing. */
function corridorFrom(v: unknown, wallet: string | null): CorridorId {
  return isCorridorId(v) ? v : activeCorridorOf(wallet);
}

const badLink = () =>
  NextResponse.json({ ok: false, error: "This link does not belong to anyone on Salda. Ask for a new one." }, { status: 404 });

/** What the asking page needs before anything is created: the mode, the corridor and the indicative rate. */
export async function GET(req: NextRequest) {
  ensureEngine();
  const wallet = targetWallet(req, req.nextUrl.searchParams.get("to"));
  if (wallet === undefined) return badLink();
  const corridor = corridorFrom(req.nextUrl.searchParams.get("corridor"), wallet);
  return runInWorld({ corridor, wallet }, () =>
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
  const wallet = targetWallet(req, body.to);
  if (wallet === undefined) return badLink();
  return runInWorld({ corridor: corridorFrom(body.corridor, wallet), wallet }, async () => {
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
