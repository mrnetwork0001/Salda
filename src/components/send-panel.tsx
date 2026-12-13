"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Check, Square } from "lucide-react";
import { eur, eurFee, ngn } from "@/lib/format";
import type { Drip, SenderView } from "@/lib/types";
import { FeeCompare } from "./fee-compare";
import { Button, Card, cx, Field, Input, Pill } from "./ui";
import type { Salda } from "./use-salda";

const PURPOSES = [
  { id: "Electricity", placeholder: "Meter number, e.g. 4512 9012 334" },
  { id: "Airtime & data", placeholder: "Phone number, e.g. 0803 555 0142" },
  { id: "Family support", placeholder: "Name, e.g. Mum" },
  { id: "Shop or market", placeholder: "Shop name" },
];
const QUICK_AMOUNTS = [4, 10, 25, 50];

export function SendPanel({ salda, state }: { salda: Salda; state: SenderView }) {
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("4");
  const [lastId, setLastId] = useState<string | null>(null);

  const amountEur = Number(amount);
  const valid = amountEur >= 0.5 && amountEur <= 500;
  const last = state.receipts.find((r) => r.id === lastId);
  const measured = state.receipts.find((r) => r.amountEur > 0);
  const networkPct = measured ? (measured.feeEur / measured.amountEur) * 100 : undefined;

  async function send() {
    const res = await salda.act(
      { type: "send", amountEur, recipient: recipient || purpose.id, category: purpose.id },
      "Sending"
    );
    if (res.ok) setLastId((res.result as { receiptId: string }).receiptId);
  }

  return (
    <div className="space-y-5">
      <Card>
        <h2 className="font-display text-xl font-semibold">Send money home</h2>
        <p className="mt-1 text-sm text-ink/60">Pay a bill or send support. It arrives in about a second.</p>

        <div className="mt-5 space-y-4">
          <div>
            <span className="text-sm font-medium text-ink/80">What is it for?</span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {PURPOSES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPurpose(p)}
                  aria-pressed={purpose.id === p.id}
                  className={cx(
                    "rounded-full border px-3.5 py-2 text-sm font-medium transition",
                    purpose.id === p.id
                      ? "border-moss-600 bg-moss-50 text-moss-800"
                      : "border-sand-300 bg-white text-ink/70 hover:bg-sand-50"
                  )}
                >
                  {p.id}
                </button>
              ))}
            </div>
          </div>

          <Field label="Who or what are you paying?">
            <Input value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder={purpose.placeholder} />
          </Field>

          <Field
            label="Amount"
            hint={
              <>
                They receive about <strong className="text-ink">{ngn((valid ? amountEur : 0) * state.eurNgn)}</strong>{" "}
                at €1 = {ngn(state.eurNgn)} (indicative rate, not a live quote)
              </>
            }
          >
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/50">€</span>
              <Input
                type="number"
                inputMode="decimal"
                min="0.5"
                max="500"
                step="0.5"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-8 text-lg font-semibold"
              />
            </div>
            <div className="mt-2 flex gap-2">
              {QUICK_AMOUNTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setAmount(String(q))}
                  className="rounded-lg bg-sand-100 px-3 py-1.5 text-sm font-medium text-ink/70 hover:bg-sand-200"
                >
                  €{q}
                </button>
              ))}
            </div>
          </Field>

          <FeeCompare amountEur={valid ? amountEur : 0} networkPct={networkPct} />

          <Button className="w-full" disabled={!valid || !!salda.busy} onClick={send}>
            <ArrowUpRight className="h-4 w-4" />
            {salda.busy === "Sending" ? "Sending…" : `Send ${eur(valid ? amountEur : 0)}`}
          </Button>
          {!valid && <p className="text-xs text-clay-600">Enter an amount between €0.50 and €500.</p>}
        </div>

        {last && (
          <div className="mt-4 flex animate-rise items-center justify-between gap-3 rounded-xl bg-moss-50 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-moss-600 text-white">
                <Check className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-moss-900">
                  {eur(last.amountEur)} arrived in {last.latencyMs} ms
                </p>
                <p className="text-xs text-moss-800/70">
                  {last.counterparty} · network fee {eurFee(last.feeEur)}
                </p>
              </div>
            </div>
            <Link href={`/r/${last.id}`} className="shrink-0 text-sm font-semibold text-moss-700 underline">
              Receipt
            </Link>
          </div>
        )}
      </Card>

      <DripCard salda={salda} state={state} />
    </div>
  );
}

function DripCard({ salda, state }: { salda: Salda; state: SenderView }) {
  const [recipient, setRecipient] = useState("Mum");
  const [amount, setAmount] = useState("5");
  const drip = state.drips[0];
  const running = drip?.status === "ACTIVE";

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Daily support</h2>
          <p className="mt-1 text-sm text-ink/60">
            A little every day instead of one lump sum. Each day is its own small payment.
          </p>
        </div>
        {drip && <DripStatus drip={drip} />}
      </div>

      {drip && <DripProgress drip={drip} />}

      {running ? (
        <Button
          variant="secondary"
          className="mt-4 w-full"
          onClick={() => salda.act({ type: "stop_drip", id: drip.id }, "Stopping")}
        >
          <Square className="h-4 w-4" /> Stop
        </Button>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="For">
              <Input value={recipient} onChange={(e) => setRecipient(e.target.value)} />
            </Field>
            <Field label="Each day (€)">
              <Input type="number" inputMode="decimal" min="0.5" max="50" step="0.5" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
          </div>
          <Button
            variant="secondary"
            className="w-full"
            disabled={!!salda.busy}
            onClick={() =>
              salda.act({ type: "start_drip", recipient, amountEur: Number(amount), days: 30, intervalMs: 2000 }, "Starting")
            }
          >
            Start 30 days of {eur(Number(amount) || 0)} a day
          </Button>
          <p className="text-xs text-ink/55">
            Sped up for the demo: one day passes every 2 seconds, so you can watch the whole month. In real use it would
            send once a day.
          </p>
        </div>
      )}
    </Card>
  );
}

function DripStatus({ drip }: { drip: Drip }) {
  if (drip.status === "ACTIVE") return <Pill tone="green">Running</Pill>;
  if (drip.status === "DONE") return <Pill tone="green">Complete</Pill>;
  if (drip.status === "FAILED") return <Pill tone="red">Stopped: payment failed</Pill>;
  return <Pill>Stopped</Pill>;
}

function DripProgress({ drip }: { drip: Drip }) {
  const sent = drip.ticks.filter((t) => t.ok);
  const average = sent.length ? Math.round(sent.reduce((sum, t) => sum + (t.latencyMs ?? 0), 0) / sent.length) : 0;
  const failed = drip.ticks.find((t) => !t.ok);

  return (
    <div className="mt-4 rounded-xl bg-sand-50 p-4">
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-ink/70">
          To <strong className="text-ink">{drip.recipient}</strong>
        </p>
        <p className="text-sm tabular-nums text-ink/70">
          Day <strong className="text-ink">{sent.length}</strong> of {drip.days}
        </p>
      </div>

      <div className="mt-3 grid grid-cols-10 gap-1.5" aria-label={`${sent.length} of ${drip.days} daily payments sent`}>
        {Array.from({ length: drip.days }, (_, i) => {
          const tick = drip.ticks[i];
          const cell = "flex aspect-square items-center justify-center rounded-md text-[10px] font-semibold";
          if (tick?.ok && tick.receiptId) {
            return (
              <Link
                key={i}
                href={`/r/${tick.receiptId}`}
                title={`Day ${i + 1}: arrived in ${tick.latencyMs} ms. Open receipt.`}
                className={cx(cell, "animate-pop bg-moss-600 text-white hover:bg-moss-700")}
              >
                {i + 1}
              </Link>
            );
          }
          return (
            <span key={i} className={cx(cell, tick ? "bg-clay-100 text-clay-600" : "bg-sand-200 text-ink/35")}>
              {i + 1}
            </span>
          );
        })}
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div>
          <dd className="text-lg font-semibold tabular-nums">{eur(sent.length * drip.amountEur)}</dd>
          <dt className="text-xs text-ink/55">sent so far</dt>
        </div>
        <div>
          <dd className="text-lg font-semibold tabular-nums">{sent.length}</dd>
          <dt className="text-xs text-ink/55">separate payments</dt>
        </div>
        <div>
          <dd className="text-lg font-semibold tabular-nums">{average ? `${average} ms` : "–"}</dd>
          <dt className="text-xs text-ink/55">average arrival</dt>
        </div>
      </dl>
      {failed && <p className="mt-3 text-xs text-clay-600">Day {failed.day} did not go through: {failed.error}</p>}
    </div>
  );
}
