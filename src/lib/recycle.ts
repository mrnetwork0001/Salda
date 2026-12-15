// Keeps the shared demo channel usable.
//
// Every payment moves money from the sender node to the recipient node, and
// nothing moves it back: in a real corridor a cash-out partner would take it
// out at the other end. With many guest wallets spending over one channel, the
// sender side would run dry. So once the recipient side holds more than a
// threshold, the recipient node pays it back to the sender node over the same
// channel: a real Fiber payment, logged in the shared Inspector log like any other.
//
// Live mode only (the simulator refills itself). Server only.

import { createHash, randomBytes } from "crypto";
import type { NewInvoiceResult, PaymentResult } from "./fiber-rpc";
import { assetChannels, builderNode, rpc } from "./gateway";
import { eurToUnits, fromHex, getAsset, getCurrency, getMode, toHex, unitsToEur } from "./money";
import type { NodeKey } from "./types";
import { runAsWallet } from "./world";

const EVERY_MS = 60_000;
/** Recycle once the recipient side holds more than this, keeping this much there. */
const THRESHOLD_EUR = () => Number(process.env.SALDA_RECYCLE_ABOVE_EUR) || 400;
const KEEP_EUR = 50;

const g = globalThis as unknown as {
  __saldaRecycleAt?: number;
  __saldaRecycling?: boolean;
};

export async function recycleLiquidity(): Promise<void> {
  if (getMode() !== "live" || process.env.SALDA_RECYCLE === "off") return;
  if (g.__saldaRecycling || Date.now() - (g.__saldaRecycleAt ?? 0) < EVERY_MS) return;
  g.__saldaRecycling = true;
  g.__saldaRecycleAt = Date.now();
  try {
    // In the shared world, so the calls are logged there and never in a visitor's own Inspector.
    await runAsWallet(null, async () => {
      // Every node that receives: the recipient node, and the builder's own node when one runs.
      for (const node of builderNode() === "chinedu" ? (["lagos", "chinedu"] as const) : (["lagos"] as const)) {
        await recycleFrom(node);
      }
    });
  } catch (err) {
    console.warn("[salda] liquidity recycle failed:", err instanceof Error ? err.message : err);
  } finally {
    g.__saldaRecycling = false;
  }
}

async function recycleFrom(node: NodeKey): Promise<void> {
  const asset = getAsset();
  const channels = await assetChannels(node, { silent: true });
  const receiverEur = unitsToEur(
    channels.reduce((sum, c) => sum + fromHex(c.local_balance), 0n),
    asset
  );
  if (receiverEur <= THRESHOLD_EUR()) return;
  const amountEur = Math.floor(receiverEur - KEEP_EUR);
  const preimage = randomBytes(32);
  const note = `demo liquidity: ${node} pays the sender node back`;
  const invoice = await rpc<NewInvoiceResult>(
    "milan",
    "new_invoice",
    {
      amount: toHex(eurToUnits(amountEur, asset)),
      currency: getCurrency(),
      description: "Salda demo liquidity, back to the sender node",
      hash_algorithm: "sha256",
      expiry: toHex(600),
      payment_preimage: "0x" + preimage.toString("hex"),
      ...(asset.udtTypeScript ? { udt_type_script: asset.udtTypeScript } : {}),
    },
    { note }
  );
  const sent = await rpc<PaymentResult>(node, "send_payment", { invoice: invoice.invoice_address }, { note });
  const hash = "0x" + createHash("sha256").update(preimage).digest("hex");
  console.log(
    `[salda] ${node} recycled ${amountEur} EUR of demo liquidity to the sender node (${sent.status}, ${hash.slice(0, 12)}…)`
  );
}
