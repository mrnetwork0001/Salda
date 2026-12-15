import { Scale } from "lucide-react";
import {
  DEFAULT_NETWORK_PCT,
  SALDA_SERVICE_PCT,
  TYPICAL_TRANSFER_PCT,
  TYPICAL_TRANSFER_SOURCE,
  TYPICAL_TRANSFER_URL,
} from "@/lib/fees";
import { money, type CorridorId } from "@/lib/corridors";

/**
 * "What would this cost elsewhere?" with the sources and the caveats on show.
 * `networkPct` is the routing fee measured on the most recent payment, if any.
 */
export function FeeCompare({
  amountEur,
  networkPct,
  corridor,
}: {
  amountEur: number;
  networkPct?: number;
  corridor?: CorridorId;
}) {
  const { s: send, fee, local: localCurrency } = money(corridor);
  const amount = Number.isFinite(amountEur) && amountEur > 0 ? amountEur : 0;
  const measured = networkPct !== undefined;
  const network = (amount * (networkPct ?? DEFAULT_NETWORK_PCT)) / 100;
  const service = (amount * SALDA_SERVICE_PCT) / 100;
  const typical = (amount * TYPICAL_TRANSFER_PCT) / 100;
  const widest = Math.max(typical, network + service, 0.0001);
  const saved = Math.max(typical - (network + service), 0);

  return (
    <section data-tour="fees" className="rounded-3xl border border-sand-200/80 bg-white p-5 shadow-soft">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-100 text-gold-700">
          <Scale className="h-[18px] w-[18px]" />
        </span>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Cost check</p>
          <p className="text-sm font-semibold text-ink">What sending {send(amount)} costs</p>
        </div>
      </div>

      <div className="mt-4 rounded-2xl bg-moss-50 p-4 ring-1 ring-inset ring-moss-100">
        <p className="text-xs font-medium text-moss-800/70">You keep about</p>
        <p className="font-display text-3xl font-semibold tabular-nums text-moss-700">{send(saved)}</p>
        <p className="text-xs text-moss-800/60">compared with a typical money transfer</p>
      </div>

      <div className="mt-4 space-y-3.5">
        <div>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-ink/65">Typical money transfer</span>
            <span className="font-semibold tabular-nums text-ink">about {send(typical)}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-sand-100">
            <div className="h-2.5 rounded-full bg-gradient-to-r from-gold-400 to-clay-600/70 transition-all duration-500" style={{ width: `${(typical / widest) * 100}%` }} />
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-ink/65">Salda</span>
            <span className="font-semibold tabular-nums text-moss-700">about {fee(network + service)}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-sand-100">
            <div
              className="h-2.5 rounded-full bg-gradient-to-r from-moss-500 to-moss-700 transition-all duration-500"
              style={{ width: `${Math.max(((network + service) / widest) * 100, 2)}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink/50">
            {fee(network)} network fee ({measured ? "measured on your last payment" : "estimate"}) +{" "}
            {fee(service)} planned Salda fee ({SALDA_SERVICE_PCT}%, not charged in this demo)
          </p>
        </div>
      </div>

      <p className="mt-4 border-t border-sand-100 pt-3 text-xs leading-relaxed text-ink/45">
        Typical cost is {TYPICAL_TRANSFER_PCT}% of the amount:{" "}
        <a className="underline hover:text-ink/70" href={TYPICAL_TRANSFER_URL} target="_blank" rel="noreferrer">
          {TYPICAL_TRANSFER_SOURCE}
        </a>
        . That figure includes paying out in local currency. Salda&apos;s does not yet: cash-out to {localCurrency.name} is simulated
        in this demo, and a real payout partner will add its own fee.
      </p>
    </section>
  );
}
