"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Check, Droplets, HeartHandshake, Smartphone, Square, Store, Zap } from "lucide-react";
import { eur, eurFee, ngn } from "@/lib/format";
import type { Drip, SenderView } from "@/lib/types";
import { FeeCompare } from "./fee-compare";
import { StoryLinks } from "./story-links";
import type { TabId } from "./story";
import { Avatar, Button, Card, cx, Field, Input, Pill, SectionHeading } from "./ui";
import type { Salda } from "./use-salda";

const PURPOSES = [
  { id: "Electricity", hint: "Prepaid meter", icon: Zap, placeholder: "Mum's meter, e.g. 4512 9012 334" },
  { id: "Airtime & data", hint: "Any network", icon: Smartphone, placeholder: "Mum's number, e.g. 0803 555 0142" },
  { id: "Family support", hint: "Pocket money", icon: HeartHandshake, placeholder: "Who it is for, e.g. Mum" },
  { id: "Shop or market", hint: "Pay a trader", icon: Store, placeholder: "Shop name" },
];
const QUICK_AMOUNTS = [4, 10, 25, 50];

export function SendPanel({
  salda,
  state,
  onNavigate,
}: {
  salda: Salda;
  state: SenderView;
  onNavigate: (tab: TabId) => void;
}) {
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("4");
  const [lastId, setLastId] = useState<string | null>(null);
  const dripRef = useRef<HTMLDivElement>(null);

  const amountEur = Number(amount);
  const valid = amountEur >= 0.5 && amountEur <= 500;
  const last = state.receipts.find((r) => r.id === lastId);
  const measured = state.receipts.find((r) => r.amountEur > 0);
  const networkPct = measured ? (measured.feeEur / measured.amountEur) * 100 : undefined;
  const Icon = purpose.icon;

  async function send() {
    const res = await salda.act(
      { type: "send", amountEur, recipient: recipient || purpose.id, category: purpose.id },
      "Sending"
    );
    if (res.ok) setLastId((res.result as { receiptId: string }).receiptId);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <Card>
          <SectionHeading
            eyebrow="Everyday support"
            title="Send money home"
            description="Pay a bill or send support to Mum in Lagos. It arrives in about a second."
          />

          <div className="mt-6 space-y-6">
            <div>
              <span className="text-sm font-medium text-ink/75">What is it for?</span>
              <div className="mt-2 grid grid-cols-2 gap-2.5 md:grid-cols-4">
                {PURPOSES.map((p) => {
                  const PIcon = p.icon;
                  const on = purpose.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPurpose(p)}
                      aria-pressed={on}
                      className={cx(
                        "flex flex-col items-start gap-3 rounded-2xl border p-4 text-left transition",
                        on
                          ? "border-moss-500 bg-moss-50/70 shadow-ring"
                          : "border-sand-200 bg-white hover:border-sand-300 hover:bg-sand-50"
                      )}
                    >
                      <span
                        className={cx(
                          "flex h-10 w-10 items-center justify-center rounded-xl transition",
                          on ? "bg-moss-600 text-white" : "bg-sand-100 text-ink/60"
                        )}
                      >
                        <PIcon className="h-5 w-5" />
                      </span>
                      <span>
                        <span className={cx("block text-sm font-semibold", on ? "text-moss-800" : "text-ink")}>{p.id}</span>
                        <span className="block text-xs text-ink/50">{p.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="overflow-hidden rounded-3xl border border-sand-200 bg-sand-50/60">
              <div className="grid divide-y divide-sand-200 md:grid-cols-2 md:divide-x md:divide-y-0">
                <label className="block p-5">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-ink/45">You send</span>
                  <span className="mt-2 flex items-baseline gap-1">
                    <span className="font-display text-3xl font-semibold text-ink/35">€</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.5"
                      max="500"
                      step="0.5"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      aria-label="Amount in euros"
                      className="w-full bg-transparent font-display text-5xl font-semibold tabular-nums tracking-tight text-ink outline-none"
                    />
                  </span>
                  <span className="mt-3 flex flex-wrap gap-1.5">
                    {QUICK_AMOUNTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setAmount(String(q))}
                        className={cx(
                          "rounded-full px-3 py-1 text-sm font-semibold transition",
                          Number(amount) === q
                            ? "bg-ink text-white"
                            : "bg-white text-ink/65 ring-1 ring-inset ring-sand-200 hover:text-ink"
                        )}
                      >
                        €{q}
                      </button>
                    ))}
                  </span>
                </label>
                <div className="flex flex-col justify-between bg-white/70 p-5">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-ink/45">They receive about</span>
                  <span className="mt-2 font-display text-4xl font-semibold tabular-nums tracking-tight text-moss-700">
                    {ngn((valid ? amountEur : 0) * state.eurNgn)}
                  </span>
                  <span className="mt-3 flex items-center gap-2 text-xs text-ink/55">
                    <Avatar name={recipient || "Mum"} size="sm" />
                    <span>
                      {purpose.id} · €1 = {ngn(state.eurNgn)}
                      <span className="block text-ink/40">Indicative rate, not a live quote</span>
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <Field label="Who or what are you paying?">
              <div className="relative">
                <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                <Input
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder={purpose.placeholder}
                  className="pl-10"
                />
              </div>
            </Field>

            <div>
              <Button size="lg" className="w-full" disabled={!valid || !!salda.busy} onClick={send}>
                {salda.busy === "Sending" ? "Sending…" : `Send ${eur(valid ? amountEur : 0)} home`}
              </Button>
              {!valid && <p className="mt-2 text-xs text-clay-600">Enter an amount between €0.50 and €500.</p>}
            </div>
          </div>

          {last && (
            <div className="mt-5 animate-rise overflow-hidden rounded-2xl border border-moss-200 bg-moss-50">
              <div className="flex items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 animate-pop items-center justify-center rounded-full bg-moss-600 text-white shadow-button">
                    <Check className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-semibold text-moss-900">
                      {eur(last.amountEur)} arrived in {last.latencyMs} ms
                    </p>
                    <p className="text-xs text-moss-800/70">
                      {last.counterparty} · network fee {eurFee(last.feeEur)}
                    </p>
                  </div>
                </div>
                <Link href={`/r/${last.id}`} className="shrink-0 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-moss-700 shadow-sm ring-1 ring-moss-200 hover:bg-moss-50">
                  Receipt
                </Link>
              </div>
              {!state.drips.some((d) => d.status === "ACTIVE") && (
                <button
                  type="button"
                  onClick={() => dripRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })}
                  className="flex w-full items-center gap-2 border-t border-moss-200 bg-white/60 px-4 py-2.5 text-left text-sm text-moss-800 transition hover:bg-white"
                >
                  <Droplets className="h-4 w-4 text-moss-600" />
                  <span>
                    <strong>Make it a habit:</strong> send a little every day instead of one lump sum.
                  </span>
                </button>
              )}
            </div>
          )}
        </Card>

        <div ref={dripRef}>
          <DripCard salda={salda} state={state} />
        </div>
      </div>

      <aside className="space-y-6 xl:sticky xl:top-28 xl:self-start">
        <FeeCompare amountEur={valid ? amountEur : 0} networkPct={networkPct} />
        <StoryLinks current="everyday" state={state} onNavigate={onNavigate} />
      </aside>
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
      <SectionHeading
        icon={Droplets}
        eyebrow="Everyday support"
        title="Daily support"
        description="A little every day instead of one lump sum. Each day is its own small payment, with its own receipt."
        action={drip && <DripStatus drip={drip} />}
      />

      {drip && <DripProgress drip={drip} />}

      {running ? (
        <Button
          variant="secondary"
          className="mt-5 w-full"
          onClick={() => salda.act({ type: "stop_drip", id: drip.id }, "Stopping")}
        >
          <Square className="h-4 w-4" /> Stop
        </Button>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="For">
              <Input value={recipient} onChange={(e) => setRecipient(e.target.value)} />
            </Field>
            <Field label="Each day (€)">
              <Input type="number" inputMode="decimal" min="0.5" max="50" step="0.5" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
          </div>
          <Button
            className="w-full"
            disabled={!!salda.busy}
            onClick={() =>
              salda.act({ type: "start_drip", recipient, amountEur: Number(amount), days: 30, intervalMs: 2000 }, "Starting")
            }
          >
            Start 30 days of {eur(Number(amount) || 0)} a day for {recipient || "them"}
          </Button>
          <p className="text-xs text-ink/50">
            Sped up for the demo: one day passes every 2 seconds, so you can watch the whole month. In real use it would
            send once a day.
          </p>
        </div>
      )}
    </Card>
  );
}

function DripStatus({ drip }: { drip: Drip }) {
  if (drip.status === "ACTIVE")
    return (
      <Pill tone="green">
        <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-moss-500" /> Running
      </Pill>
    );
  if (drip.status === "DONE") return <Pill tone="green">Complete</Pill>;
  if (drip.status === "FAILED") return <Pill tone="red">Stopped: payment failed</Pill>;
  return <Pill>Stopped</Pill>;
}

function DripProgress({ drip }: { drip: Drip }) {
  const sent = drip.ticks.filter((t) => t.ok);
  const average = sent.length ? Math.round(sent.reduce((sum, t) => sum + (t.latencyMs ?? 0), 0) / sent.length) : 0;
  const failed = drip.ticks.find((t) => !t.ok);

  return (
    <div className="mt-5 rounded-2xl border border-sand-200 bg-sand-50/60 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-ink/70">
          <Avatar name={drip.recipient} size="sm" />
          To <strong className="text-ink">{drip.recipient}</strong>
        </p>
        <p className="text-sm tabular-nums text-ink/60">
          Day <strong className="text-ink">{sent.length}</strong> of {drip.days}
        </p>
      </div>

      <div
        className="mt-4 grid grid-cols-10 gap-1.5 lg:grid-cols-[repeat(15,minmax(0,1fr))]"
        aria-label={`${sent.length} of ${drip.days} daily payments sent`}
      >
        {Array.from({ length: drip.days }, (_, i) => {
          const tick = drip.ticks[i];
          const cell = "flex aspect-square items-center justify-center rounded-lg text-[10px] font-semibold";
          if (tick?.ok && tick.receiptId) {
            return (
              <Link
                key={i}
                href={`/r/${tick.receiptId}`}
                title={`Day ${i + 1}: arrived in ${tick.latencyMs} ms. Open receipt.`}
                className={cx(cell, "animate-pop bg-gradient-to-br from-moss-500 to-moss-700 text-white shadow-sm hover:brightness-110")}
              >
                {i + 1}
              </Link>
            );
          }
          return (
            <span key={i} className={cx(cell, tick ? "bg-clay-100 text-clay-600" : "bg-white text-ink/30 ring-1 ring-inset ring-sand-200")}>
              {i + 1}
            </span>
          );
        })}
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2">
        {[
          { v: eur(sent.length * drip.amountEur), l: "sent so far" },
          { v: String(sent.length), l: "separate payments" },
          { v: average ? `${average} ms` : "–", l: "average arrival" },
        ].map((s) => (
          <div key={s.l} className="rounded-xl bg-white p-3 text-center ring-1 ring-inset ring-sand-200">
            <dd className="text-lg font-semibold tabular-nums">{s.v}</dd>
            <dt className="text-xs text-ink/50">{s.l}</dt>
          </div>
        ))}
      </dl>
      {failed && <p className="mt-3 text-xs text-clay-600">Day {failed.day} did not go through: {failed.error}</p>}
    </div>
  );
}
