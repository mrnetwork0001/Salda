import { NextRequest, NextResponse } from "next/server";
import { worldOfReceipt } from "@/lib/db";
import { findReceipt } from "@/lib/views";
import { runInWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

/** Public receipt. Only settled payments have one, so the preimage is safe to show. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const receipt = runInWorld(worldOfReceipt(id), () => findReceipt(id));
  if (!receipt) return NextResponse.json({ ok: false, error: "Receipt not found" }, { status: 404 });
  return NextResponse.json(receipt);
}
