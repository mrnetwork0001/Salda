// How a delivery (airtime, electricity token, bank transfer) reads on screen.
// Shared by the send screen, Activity and the public receipt.

import type { Delivery } from "@/lib/types";
import { cx, Pill } from "./ui";

const WHAT: Record<Delivery["kind"], string> = {
  airtime: "Airtime",
  data: "Data bundle",
  electricity: "Electricity token",
  bank: "Bank transfer",
};

export function deliveryWords(d: Delivery): { tone: "green" | "gold" | "red" | "neutral"; status: string; what: string } {
  const what = WHAT[d.kind];
  switch (d.status) {
    case "queued":
      return { tone: "gold", status: "Delivering", what };
    case "processing":
      return { tone: "gold", status: "On its way", what };
    case "delivered":
      return { tone: "green", status: d.testMode ? "Delivered in test mode" : "Delivered", what };
    case "failed":
      return { tone: "red", status: "Not delivered", what };
    default:
      return { tone: "neutral", status: d.kind === "bank" ? "Ready to cash out" : "Arrived as money", what };
  }
}

/** One line for lists: "Airtime · Delivered in test mode". */
export function DeliveryPill({ delivery }: { delivery: Delivery }) {
  const w = deliveryWords(delivery);
  return (
    <Pill tone={w.tone}>
      {w.what} · {w.status}
    </Pill>
  );
}

/** The fuller block: status, who delivered it, the token, and what went wrong if anything did. */
export function DeliveryDetail({ delivery, className }: { delivery: Delivery; className?: string }) {
  const w = deliveryWords(delivery);
  const by =
    delivery.provider === "none"
      ? null
      : `Through ${delivery.provider}${delivery.testMode ? ", in its test mode: nothing real is delivered" : ""}.`;
  return (
    <div className={cx("space-y-1.5 text-sm", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <DeliveryPill delivery={delivery} />
        {delivery.bankName && (
          <span className="text-xs text-ink/55">
            {delivery.bankName} · {delivery.target}
            {delivery.accountName ? ` · ${delivery.accountName}` : ""}
          </span>
        )}
      </div>
      {delivery.token && (
        <p className="font-mono text-base font-semibold tracking-wider text-ink">
          {delivery.token}
          {delivery.units ? <span className="ml-2 font-sans text-xs font-medium text-ink/55">{delivery.units}</span> : null}
        </p>
      )}
      {delivery.detail && <p className="text-xs text-ink/60">{delivery.detail}</p>}
      {delivery.status === "failed" && (
        <p className="text-xs text-ink/60">The money itself still arrived in full; only the {w.what.toLowerCase()} was not issued.</p>
      )}
      {by && delivery.status !== "not_connected" && <p className="text-xs text-ink/45">{by}</p>}
    </div>
  );
}
