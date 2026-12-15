import { NextRequest, NextResponse } from "next/server";
import { ownWalletStatus, registerTenant, stationDrop } from "@/lib/lsp";
import { walletOf } from "@/lib/wallet-auth";

export const dynamic = "force-dynamic";

// A wallet of the sender's own (see src/lib/lsp.ts).
//   GET                                the LSP's trusted settings, or why there is none
//   POST { type: "register", proof }   register this browser's channel identity with the LSP
//   POST { type: "station", address }  starter test CKB for this browser's new wallet

export async function GET() {
  return NextResponse.json(await ownWalletStatus());
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const wallet = walletOf(req);
    if (body.type === "register") {
      const proof = body.proof && typeof body.proof === "object" ? (body.proof as Record<string, string>) : {};
      // The reply carries this browser's own tenant token, never the operator token.
      return NextResponse.json({ ok: true, result: await registerTenant(wallet, proof) });
    }
    if (body.type === "station") {
      return NextResponse.json({ ok: true, result: await stationDrop(wallet, body.address) });
    }
    throw new Error("Unknown action");
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Unexpected error" }, { status: 400 });
  }
}
