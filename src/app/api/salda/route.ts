import { NextRequest, NextResponse } from "next/server";
import {
  contributeToAjo,
  createMilestoneEscrow,
  executeDirectPayment,
  saldaState,
  updateEscrowStatus,
} from "@/lib/salda-store";

export async function GET() {
  return NextResponse.json(saldaState);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    switch (body.type) {
      case "direct_payment": {
        const payment = await executeDirectPayment({
          recipient: String(body.recipient || "IKEDC Electricity"),
          category: body.category || "Electricity",
          amountEur: Number(body.amountEur || 4),
        });
        return NextResponse.json({ ok: true, payment, state: saldaState });
      }

      case "create_escrow": {
        const escrow = await createMilestoneEscrow({
          title: String(body.title || "Milestone Delivery"),
          vendor: String(body.vendor || "Lagos Vendor"),
          amountEur: Number(body.amountEur || 50),
        });
        return NextResponse.json({ ok: true, escrow, state: saldaState });
      }

      case "escrow_action": {
        const escrow = await updateEscrowStatus(
          String(body.id),
          body.action,
          body.proofNote ? String(body.proofNote) : undefined
        );
        return NextResponse.json({ ok: true, escrow, state: saldaState });
      }

      case "ajo_contribute": {
        const circle = await contributeToAjo();
        return NextResponse.json({ ok: true, circle, state: saldaState });
      }

      default:
        return NextResponse.json({ ok: false, error: "Unknown action type" }, { status: 400 });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
