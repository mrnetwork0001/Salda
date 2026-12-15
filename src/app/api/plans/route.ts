import { NextRequest, NextResponse } from "next/server";
import { isNetwork } from "@/lib/ng-networks";
import { clubkonnectConfigured, dataPlans } from "@/lib/providers/clubkonnect";
import { realLeftToday, realLimits } from "@/lib/real-budget";

export const dynamic = "force-dynamic";

/** Nigerian data bundles a sender can buy for real right now: within the per-send limit. */
export async function GET(req: NextRequest) {
  const network = req.nextUrl.searchParams.get("network");
  if (!isNetwork(network)) return NextResponse.json({ error: "Unknown network" }, { status: 400 });
  if (!clubkonnectConfigured() || !realLimits().enabled) return NextResponse.json({ plans: [], connected: false });
  try {
    const { perSend } = realLimits();
    const plans = (await dataPlans(network)).filter((p) => p.amount <= perSend).slice(0, 12);
    return NextResponse.json({ plans, connected: true, leftToday: realLeftToday() });
  } catch {
    return NextResponse.json({ error: "Could not load data bundles. Try again in a moment." }, { status: 502 });
  }
}
