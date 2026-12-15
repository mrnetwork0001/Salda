import { NextRequest, NextResponse } from "next/server";
import { withLock, worldOfVendor } from "@/lib/db";
import { ensureEngine } from "@/lib/engine";
import { submitProof } from "@/lib/escrow";
import { vendorView } from "@/lib/views";
import { runInWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  ensureEngine();
  const { token } = await params;
  const view = runInWorld(worldOfVendor(token), () => vendorView(token));
  if (!view) return NextResponse.json({ ok: false, error: "This link is not valid" }, { status: 404 });
  return NextResponse.json(view);
}

/** The vendor sends proof that a stage is done: a note and, optionally, a photo. */
export async function POST(req: NextRequest, { params }: Ctx) {
  ensureEngine();
  const { token } = await params;
  return runInWorld(worldOfVendor(token), () => submit(req, token));
}

async function submit(req: NextRequest, token: string) {
  try {
    const body = (await req.json()) as { milestoneId?: string; note?: string; photo?: string };
    await withLock(async () => submitProof(token, String(body.milestoneId), String(body.note ?? ""), body.photo));
  } catch (err) {
    const error = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ ok: false, error }, { status: 400 });
  }
  return NextResponse.json({ ok: true, state: vendorView(token) });
}
