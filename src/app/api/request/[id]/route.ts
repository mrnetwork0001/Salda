import { NextRequest, NextResponse } from "next/server";
import { saveDb, withLock, worldOfRequest } from "@/lib/db";
import { ensureEngine } from "@/lib/engine";
import { declineRequest, payRequest, requestView, withdrawRequest } from "@/lib/requests";
import { runInWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  ensureEngine();
  const { id } = await params;
  const view = runInWorld(worldOfRequest(id), () => requestView(id));
  if (!view) return NextResponse.json({ ok: false, error: "This request was not found" }, { status: 404 });
  return NextResponse.json(view);
}

/**
 * pay: the sender's node pays the request's invoice.
 * decline: the sender says no, with an optional kind message.
 * withdraw: the person who asked takes it back (needs their token).
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  ensureEngine();
  const { id } = await params;
  return runInWorld(worldOfRequest(id), () => act(req, id));
}

async function act(req: NextRequest, id: string) {
  try {
    const body = (await req.json()) as { action?: string; message?: unknown; token?: unknown };
    await withLock(async () => {
      switch (body.action) {
        case "pay":
          return payRequest(id);
        case "decline":
          return declineRequest(id, body.message);
        case "withdraw":
          return withdrawRequest(id, body.token);
        default:
          throw new Error("Unknown action");
      }
    });
    saveDb();
  } catch (err) {
    saveDb();
    const error = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ ok: false, error, view: requestView(id) }, { status: 400 });
  }
  return NextResponse.json({ ok: true, view: requestView(id) });
}
