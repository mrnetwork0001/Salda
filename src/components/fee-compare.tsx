import {
  DEFAULT_NETWORK_PCT,
  SALDA_SERVICE_PCT,
  TYPICAL_TRANSFER_PCT,
  TYPICAL_TRANSFER_SOURCE,
  TYPICAL_TRANSFER_URL,
} from "@/lib/fees";
import { eur, eurFee } from "@/lib/format";

/**
 * "What would this cost elsewhere?" with the sources and the caveats on show.
 * `networkPct` is the routing fee measured on the most recent payment, if any.
 */
export function FeeCompare({ amountEur, networkPct }: { amountEur: number; networkPct?: number }) {
  const amount = Number.isFinite(amountEur) && amountEur > 0 ? amountEur : 0;
  const measured = networkPct !== undefined;
  const network = (amount * (networkPct ?? DEFAULT_NETWORK_PCT)) / 100;
  const service = (amount * SALDA_SERVICE_PCT) / 100;
  const typical = (amount * TYPICAL_TRANSFER_PCT) / 100;
  const widest = Math.max(typical, network + service, 0.0001);

  return (
    <div className="rounded-xl border border-sand-200 bg-sand-50 p-4">
      <p className="text-sm font-semibold text-ink">What sending {eur(amount)} costs</p>

      <div className="mt-3 space-y-3">
        <div>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-ink/70">Typical money transfer</span>
            <span className="font-semibold tabular-nums text-ink">about {eur(typical)}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-sand-200">
            <div className="h-2 rounded-full bg-gold-400" style={{ width: `${(typical / widest) * 100}%` }} />
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-ink/70">Salda</span>
            <span className="font-semibold tabular-nums text-moss-700">about {eurFee(network + service)}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-sand-200">
            <div
              className="h-2 rounded-full bg-moss-600"
              style={{ width: `${Math.max(((network + service) / widest) * 100, 1.5)}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-ink/55">
            {eurFee(network)} network fee ({measured ? "measured on your last payment" : "estimate"}) +{" "}
            {eurFee(service)} planned Salda fee ({SALDA_SERVICE_PCT}%, not charged in this demo)
          </p>
        </div>
      </div>

      <p className="mt-3 border-t border-sand-200 pt-3 text-xs leading-relaxed text-ink/55">
        Typical cost is {TYPICAL_TRANSFER_PCT}% of the amount:{" "}
        <a className="underline" href={TYPICAL_TRANSFER_URL} target="_blank" rel="noreferrer">
          {TYPICAL_TRANSFER_SOURCE}
        </a>
        . That figure includes paying out in local currency. Salda&apos;s does not yet: cash-out to naira is simulated
        in this demo, and a real payout partner will add its own fee.
      </p>
    </div>
  );
}
