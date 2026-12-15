import { NextRequest, NextResponse } from "next/server";
import { worldOfReceipt } from "@/lib/db";
import { deliveryOf, publicDelivery } from "@/lib/deliveries";
import { findReceipt } from "@/lib/views";
import { runInWorld } from "@/lib/world";

export const dynamic = "force-dynamic";

/** Public receipt. Only settled payments have one, so the preimage is safe to show. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = runInWorld(worldOfReceipt(id), () => {
    const receipt = findReceipt(id);
    // What the payment became at the other end, with the phone, meter or account number masked.
    return receipt ? { ...receipt, delivery: publicDelivery(deliveryOf(id)) } : null;
  });
  if (!found) return NextResponse.json({ ok: false, error: "Receipt not found" }, { status: 404 });
  return NextResponse.json(found);
}
