"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** One real day, the stream's normal interval. */
const DAY_MS = 86_400_000;
import { Check, Copy, Droplets, HeartHandshake, Hourglass, Inbox, KeyRound, Landmark, Smartphone, Square, Store, Wallet, Zap } from "lucide-react";
import { ID_CHANNELS, NG_BANKS, TEST_VALUES } from "@/lib/banks";
import { moneyOf, rateSourceLine, type Corridor } from "@/lib/corridors";
import { dateTime, duration } from "@/lib/format";
import { detectNetwork, NETWORK_NAMES, ngLocal, type Network } from "@/lib/ng-networks";
import type { DeliveryKind, Drip, ProviderState, PublicPaymentRequest, RequestView, SenderView } from "@/lib/types";
import { DeliveryDetail } from "./delivery-status";
import { FeeCompare } from "./fee-compare";
import { StoryLinks } from "./story-links";
import { openRequests, purposePhrase, REQUEST_STATUS, requestIcon, type TabId } from "./story";
import { Avatar, Button, buttonClass, Card, cx, Field, Input, inputClass, Pill, SectionHeading, useServerNow } from "./ui";
import { hasOwnKey } from "./own-wallet";
import { useOwnWallet } from "./use-own-wallet";
import type { Salda } from "./use-salda";

/** What a payment can be for, with examples in the corridor's own words. */
function purposesFor(c: Corridor) {
  const mum = c.people.mum;
  return [
    { id: "Electricity", hint: c.send.electricityHint, icon: Zap, placeholder: `${mum}'s meter, e.g. ${c.send.meterExample}` },
    { id: "Airtime & data", hint: "Any network", icon: Smartphone, placeholder: `${mum}'s number, e.g. ${c.send.phoneExample}` },
    {
      id: "Bank account",
      hint: c.recipient.currency.code === "NGN" ? "Any Nigerian bank" : "Bank or e-wallet",
      icon: Landmark,
      placeholder: "Account number",
    },
    { id: "Family support", hint: "Pocket money", icon: HeartHandshake, placeholder: `Who it is for, e.g. ${mum}` },
    { id: "Shop or market", hint: "Pay a trader", icon: Store, placeholder: "Shop name" },
  ];
}

const KIND_OF: Record<string, DeliveryKind> = {
  Electricity: "electricity",
  "Airtime & data": "airtime",
  "Bank account": "bank",
};

interface DataPlan {
  code: string;
  name: string;
  amount: number;
}

/** The same checks the server makes, so the button only lights up when the details are complete. */
function deliveryProblem(
  kind: DeliveryKind,
  target: string,
  bank: string,
  holder: string,
  nigeria: boolean,
  network: Network | null,
  plan: DataPlan | undefined,
  localAmount: number
): string | null {
  const d = target.replace(/[\s-]/g, "");
  if ((kind === "airtime" || kind === "data") && nigeria) {
    if (!ngLocal(target)) return "Enter a Nigerian phone number, e.g. 0803 555 0142";
    if (!network) return "Choose the mobile network";
    if (kind === "data" && !plan) return "Choose a data bundle";
    if (plan && plan.amount > localAmount + 1) return "The amount is less than the bundle's price";
    return null;
  }
  if (kind === "airtime") return /^\+?\d{10,14}$/.test(d) ? null : "Enter the phone number to top up";
  if (kind === "electricity") return /^\d{11,13}$/.test(d) ? null : "Enter the prepaid meter number (11 to 13 digits)";
  if (!bank) return "Choose the bank";
  if (!/^\d{6,20}$/.test(d)) return "Enter the account number";
  if (!nigeria && !holder.trim()) return "Add the account holder's name";
  return null;
}

export function SendPanel({
  salda,
  state,
  onNavigate,
}: {
  salda: Salda;
  state: SenderView;
  onNavigate: (tab: TabId) => void;
}) {
  const money = moneyOf(state);
  const { s: send, l: local, fee, corridor } = money;
  const PURPOSES = purposesFor(corridor);
  const [purposeId, setPurposeId] = useState(PURPOSES[0].id);
  const purpose = PURPOSES.find((p) => p.id === purposeId) ?? PURPOSES[0];
  const [recipient, setRecipient] = useState("");
  const [bank, setBank] = useState("");
  const [holder, setHolder] = useState("");
  const [topup, setTopup] = useState<"airtime" | "data">("airtime");
  const [networkPick, setNetworkPick] = useState<Network | "">("");
  const [plans, setPlans] = useState<DataPlan[] | null>(null);
  const [planCode, setPlanCode] = useState("");
  const [amount, setAmount] = useState(String(corridor.send.defaultAmount));
  const [lastId, setLastId] = useState<string | null>(null);
  const dripRef = useRef<HTMLDivElement>(null);
  const own = useOwnWallet();
  const ownReady = own.phase === "ready" && !!own.channel?.ready;
  const [source, setSource] = useState<"salda" | "own">("salda");
  const fromOwn = source === "own" && ownReady;
  const [ownBusy, setOwnBusy] = useState(false);

  // Typed in the sender's currency (euros or ringgit); Salda keeps the internal euro amount.
  const typed = Number(amount);
  const valid = typed >= corridor.send.min && typed <= corridor.send.max;
  const amountEur = valid ? money.fromSend(typed) : 0;
  // Paying from the own wallet, what its channel can send limits the amount instead of the guest balance.
  const ownAvailable = own.cfg ? Number(own.spendable) / 1e8 / own.cfg.unitsPerEur : 0;
  const available = fromOwn ? ownAvailable : state.balance?.availableEur;
  const overBalance = valid && available !== undefined && amountEur > available + 1e-9;
  const last = state.receipts.find((r) => r.id === lastId);
  const measured = state.receipts.find((r) => r.amountEur > 0);
  const networkPct = measured ? (measured.feeEur / measured.amountEur) * 100 : undefined;
  const Icon = purpose.icon;
  const nigeria = corridor.recipient.currency.code === "NGN";
  const banks = nigeria ? NG_BANKS : ID_CHANNELS;
  const baseKind = KIND_OF[purpose.id] as DeliveryKind | undefined;
  const kind: DeliveryKind | undefined = baseKind === "airtime" && nigeria && topup === "data" ? "data" : baseKind;
  const provider = kind ? state.providers?.[kind] : undefined;
  const network: Network | null = nigeria && (kind === "airtime" || kind === "data") ? networkPick || detectNetwork(recipient) : null;
  const plan = plans?.find((p) => p.code === planCode);
  const localAmount = amountEur * state.eurNgn;
  const problem = kind ? deliveryProblem(kind, recipient, bank, holder, nigeria, network, plan, localAmount) : null;

  // Data bundles for the number's network, within the real top-up limit.
  useEffect(() => {
    if (kind !== "data" || !network) return;
    let stale = false;
    setPlans(null);
    setPlanCode("");
    fetch(`/api/plans?network=${network}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { plans?: DataPlan[] }) => !stale && setPlans(j.plans ?? []))
      .catch(() => !stale && setPlans([]));
    return () => {
      stale = true;
    };
  }, [kind, network]);

  function choosePlan(p: DataPlan) {
    setPlanCode(p.code);
    // Enough to cover the bundle, in the sender's currency, never under the minimum send.
    const inSend = Math.ceil(money.toSend(p.amount / state.eurNgn) * 100) / 100;
    setAmount(String(Math.max(corridor.send.min, inSend)));
  }
  const lastDelivery = last ? state.deliveries?.find((d) => d.receiptId === last.id) : undefined;

  function fillTestValues() {
    if (kind === "electricity") setRecipient(TEST_VALUES.meter);
    if (kind === "bank") {
      const t = nigeria ? TEST_VALUES.ngAccount : TEST_VALUES.idAccount;
      setBank(t.bank);
      setRecipient(t.account);
      if (!nigeria) setHolder(TEST_VALUES.idAccount.holder);
    }
  }

  async function sendNow() {
    // The receipt names who it is for: Mum by default, with a meter or phone number kept as a detail.
    const typedIn = recipient.trim();
    const mum = corridor.people.mum;
    const bankName = banks.find((b) => b.code === bank)?.name;
    const forWhom =
      purpose.id === "Shop or market"
        ? typedIn || "Shop"
        : kind === "bank"
          ? `${holder.trim() || mum} · ${bankName ?? "Bank"}`
          : !typedIn
            ? mum
            : /^[\d\s+()-]+$/.test(typedIn)
              ? `${mum} · ${typedIn}`
              : typedIn;
    const deliver = kind
      ? {
          kind,
          target: typedIn,
          bank: kind === "bank" ? bank : undefined,
          accountName: holder.trim() || undefined,
          network: networkPick || undefined,
          plan: kind === "data" ? planCode : undefined,
        }
      : undefined;
    if (fromOwn) return sendFromOwn({ amountEur, recipient: forWhom, category: purpose.id, deliver });
    const res = await salda.act({ type: "send", amountEur, recipient: forWhom, category: purpose.id, deliver }, "Sending");
    if (res.ok) setLastId((res.result as { receiptId: string }).receiptId);
  }

  /** Salda makes the invoice, this browser pays it from its own channel, Salda confirms it arrived. */
  async function sendFromOwn(payload: Record<string, unknown>) {
    setOwnBusy(true);
    try {
      const prep = await salda.act({ type: "own_send_prepare", ...payload }, "Sending");
      if (!prep.ok) return;
      const { id, invoice, amountUnits, maxFeeUnits } = prep.result as {
        id: string;
        invoice: string;
        amountUnits: string;
        maxFeeUnits: string;
      };
      const t0 = performance.now();
      let paid;
      try {
        paid = await own.pay(invoice, BigInt(amountUnits), BigInt(maxFeeUnits), true);
      } catch (err) {
        salda.notify(err instanceof Error ? err.message : "Your wallet could not pay, so nothing was sent.", "error");
        return;
      }
      if (paid.status !== "Success") {
        salda.notify("The payment did not go through, so nothing was sent. Your money is still in your wallet.", "error");
        return;
      }
      const res = await salda.act(
        { type: "own_send_confirm", id, feeUnits: String(paid.fee ?? 0n), latencyMs: Math.round(performance.now() - t0) },
        "Sending"
      );
      if (res.ok) setLastId((res.result as { receiptId: string }).receiptId);
    } finally {
      setOwnBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <OpenRequests salda={salda} state={state} />

        <Card tour="send-form">
          <SectionHeading
            eyebrow="Everyday support"
            title="Send money home"
            description={`Pay a bill or send support to ${corridor.people.mum} in ${corridor.recipient.city}. It is built to arrive in about a second.`}
          />

          <div className="mt-6 space-y-6">
            <div>
              <span className="text-sm font-medium text-ink/75">What is it for?</span>
              <div className="mt-2 grid grid-cols-2 gap-2.5 md:grid-cols-3 2xl:grid-cols-5">
                {PURPOSES.map((p) => {
                  const PIcon = p.icon;
                  const on = purpose.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        if (p.id !== purpose.id) setRecipient("");
                        setPurposeId(p.id);
                      }}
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
                    <span className="font-display text-3xl font-semibold text-ink/35">{money.send.symbol}</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min={corridor.send.min}
                      max={corridor.send.max}
                      step="0.5"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      aria-label={`Amount in ${money.send.name}`}
                      className="w-full bg-transparent font-display text-5xl font-semibold tabular-nums tracking-tight text-ink outline-none"
                    />
                  </span>
                  <span className="mt-3 flex flex-wrap gap-1.5">
                    {corridor.send.quickAmounts.map((q) => (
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
                        {send(money.fromSend(q), 0)}
                      </button>
                    ))}
                  </span>
                </label>
                <div className="flex flex-col justify-between bg-white/70 p-5">
                  <span className="text-xs font-semibold uppercase tracking-[0.12em] text-ink/45">They receive about</span>
                  <span className="mt-2 font-display text-4xl font-semibold tabular-nums tracking-tight text-moss-700">
                    {local(amountEur * state.eurNgn)}
                  </span>
                  <span className="mt-3 flex items-center gap-2 text-xs text-ink/55">
                    <Avatar name={(kind ? holder : recipient) || corridor.people.mum} size="sm" />
                    <span>
                      {purpose.id} · {money.rate}
                      <span className="block text-ink/40">
                        {rateSourceLine(state.rate)}
                        {state.rate?.live && state.rate.provider === "ExchangeRate-API" && (
                          <>
                            {" · "}
                            <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="underline underline-offset-2">
                              Rates By Exchange Rate API
                            </a>
                          </>
                        )}
                      </span>
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {kind === "bank" && (
              <div className={cx("grid gap-4", nigeria ? "md:grid-cols-2" : "md:grid-cols-3")}>
                <Field label={nigeria ? "Bank" : "Bank or e-wallet"}>
                  <select value={bank} onChange={(e) => setBank(e.target.value)} className={inputClass}>
                    <option value="">Choose…</option>
                    {banks.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Account number">
                  <Input
                    inputMode="numeric"
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    placeholder={nigeria ? "10 digits" : "Account or phone number"}
                  />
                </Field>
                {!nigeria && (
                  <Field label="Account holder">
                    <Input value={holder} onChange={(e) => setHolder(e.target.value)} placeholder={`e.g. ${corridor.people.mum}`} />
                  </Field>
                )}
              </div>
            )}

            {baseKind === "airtime" && nigeria && (
              <div className="inline-flex rounded-xl bg-sand-100 p-1" role="group" aria-label="Airtime or data">
                {(["airtime", "data"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={topup === t}
                    onClick={() => setTopup(t)}
                    className={cx(
                      "rounded-lg px-4 py-1.5 text-sm font-semibold transition",
                      topup === t ? "bg-white text-ink shadow-sm" : "text-ink/55 hover:text-ink"
                    )}
                  >
                    {t === "airtime" ? "Airtime" : "Data bundle"}
                  </button>
                ))}
              </div>
            )}

            {kind !== "bank" && (
              <div className={cx("grid gap-4", nigeria && (kind === "airtime" || kind === "data") ? "md:grid-cols-[minmax(0,1fr)_200px]" : "")}>
                <Field
                  label={
                    kind === "airtime" || kind === "data"
                      ? "Phone number to top up"
                      : kind === "electricity"
                        ? "Prepaid meter number"
                        : "Who or what are you paying?"
                  }
                >
                  <div className="relative">
                    <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                    <Input
                      value={recipient}
                      inputMode={kind ? "tel" : undefined}
                      onChange={(e) => setRecipient(e.target.value)}
                      placeholder={purpose.placeholder}
                      className="pl-10"
                    />
                  </div>
                </Field>
                {nigeria && (kind === "airtime" || kind === "data") && (
                  <Field label="Network">
                    <select
                      value={networkPick}
                      onChange={(e) => setNetworkPick(e.target.value as Network | "")}
                      className={inputClass}
                    >
                      <option value="">
                        {detectNetwork(recipient) ? `${NETWORK_NAMES[detectNetwork(recipient)!]} · auto` : "Pick or type the number"}
                      </option>
                      {(Object.keys(NETWORK_NAMES) as Network[]).map((n) => (
                        <option key={n} value={n}>
                          {NETWORK_NAMES[n]}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
            )}

            {kind === "data" && (
              <div>
                <span className="text-sm font-medium text-ink/75">Data bundle</span>
                {!network ? (
                  <p className="mt-1.5 text-xs text-ink/55">Enter the phone number to see bundles for its network.</p>
                ) : plans === null ? (
                  <p className="mt-1.5 text-xs text-ink/55">Loading {NETWORK_NAMES[network]} bundles…</p>
                ) : plans.length === 0 ? (
                  <p className="mt-1.5 text-xs text-ink/55">No {NETWORK_NAMES[network]} bundles are available right now.</p>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
                    {plans.map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        aria-pressed={planCode === p.code}
                        onClick={() => choosePlan(p)}
                        className={cx(
                          "rounded-xl border px-3 py-2.5 text-left transition",
                          planCode === p.code
                            ? "border-moss-500 bg-moss-50/70 shadow-ring"
                            : "border-sand-200 bg-white hover:border-sand-300 hover:bg-sand-50"
                        )}
                      >
                        <span className="block text-sm font-semibold leading-snug">{p.name}</span>
                        <span className="block text-xs text-ink/55">{local(p.amount)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {kind && (
              <ProviderNote
                kind={kind}
                provider={provider}
                mum={corridor.people.mum}
                localAmount={kind === "data" ? (plan?.amount ?? 0) : Math.floor(localAmount)}
                extraLocal={kind === "data" && plan ? Math.floor(localAmount - plan.amount) : 0}
                formatLocal={(n) => local(n)}
                onTestValues={fillTestValues}
              />
            )}

            {own.phase !== "off" && (own.phase !== "loading" || hasOwnKey()) && (
              <div data-tour="send-source">
                <span className="text-sm font-medium text-ink/75">Pay from</span>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                  <SourceOption
                    on={!fromOwn}
                    icon={Wallet}
                    title="Salda balance"
                    hint={state.balance ? `${send(state.balance.availableEur)} test money to send` : "Your test money"}
                    onClick={() => setSource("salda")}
                  />
                  <SourceOption
                    on={fromOwn}
                    icon={KeyRound}
                    title="Your own wallet"
                    hint={
                      ownReady
                        ? `${send(ownAvailable)} · keys only in this browser`
                        : own.phase === "loading"
                          ? "Opening your wallet…"
                          : own.channel
                          ? "Your channel is still opening"
                          : "Set it up once: keys only in this browser"
                    }
                    onClick={() => (ownReady ? setSource("own") : own.phase !== "loading" && onNavigate("wallet"))}
                  />
                </div>
              </div>
            )}

            <div>
              <Button size="lg" className="w-full" disabled={!valid || overBalance || !!problem || !!salda.busy || ownBusy} onClick={sendNow}>
                {salda.busy === "Sending" || ownBusy
                  ? fromOwn
                    ? "Signing and sending…"
                    : "Sending…"
                  : `Send ${send(amountEur)} home${fromOwn ? " from your wallet" : ""}`}
              </Button>
              {!valid && (
                <p className="mt-2 text-xs text-clay-600">
                  Enter an amount between {send(money.fromSend(corridor.send.min))} and {send(money.fromSend(corridor.send.max))}.
                </p>
              )}
              {valid && !overBalance && problem && recipient.trim() !== "" && (
                <p className="mt-2 text-xs text-clay-600">{problem}.</p>
              )}
              {overBalance && (
                <p className="mt-2 text-xs text-clay-600">
                  {fromOwn
                    ? `Your own wallet can send ${send(available!)} right now.`
                    : `You have ${send(available!)} available to send right now. Money set aside for stages or the circle comes back to this balance if it is returned.`}
                </p>
              )}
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
                      {send(last.amountEur)} arrived in {last.latencyMs} ms
                    </p>
                    <p className="text-xs text-moss-800/70">
                      {last.counterparty} · network fee {fee(last.feeEur)}
                    </p>
                  </div>
                </div>
                <Link href={`/r/${last.id}`} className="shrink-0 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-moss-700 shadow-sm ring-1 ring-moss-200 hover:bg-moss-50">
                  Receipt
                </Link>
              </div>
              {lastDelivery && <DeliveryDetail delivery={lastDelivery} className="border-t border-moss-200 bg-white/70 px-4 py-3" />}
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

      <aside className="min-w-0 space-y-6 xl:sticky xl:top-28 xl:self-start">
        <LetMumAsk state={state} />
        <FeeCompare amountEur={amountEur} networkPct={networkPct} corridor={state.corridor} />
        <StoryLinks current="everyday" state={state} onNavigate={onNavigate} />
      </aside>
    </div>
  );
}

/** Who turns the money into airtime, a token or a bank transfer, and whether that is real here. */
function ProviderNote({
  kind,
  provider,
  mum,
  localAmount,
  extraLocal,
  formatLocal,
  onTestValues,
}: {
  kind: DeliveryKind;
  provider?: ProviderState;
  mum: string;
  /** What this payment would deliver, in the recipient's currency. */
  localAmount: number;
  /** For a bundle cheaper than the payment: what arrives on top of it as money. */
  extraLocal: number;
  formatLocal: (n: number) => string;
  onTestValues: () => void;
}) {
  const what =
    kind === "airtime" ? "the airtime" : kind === "data" ? "the bundle" : kind === "electricity" ? "the token" : "the transfer";
  const canFill = (kind === "electricity" || kind === "bank") && provider?.connected && provider.testMode;
  let text: string;
  if (provider?.connected && provider.realUpTo !== undefined) {
    // Real top-ups, within a small budget shared by everyone trying the demo.
    const limits = `Real top-ups in this demo: up to ${formatLocal(provider.realUpTo)} each, ${formatLocal(provider.realLeftToday ?? 0)} left today for everyone.`;
    const fits = localAmount <= provider.realUpTo && localAmount <= (provider.realLeftToday ?? 0);
    if (kind === "data")
      text = `Real data: ${provider.provider} sends the bundle to ${mum}'s phone a few seconds after the payment arrives.${
        extraLocal >= 50 ? ` The other ${formatLocal(extraLocal)} of the payment arrives on ${mum}'s side as money.` : ""
      } ${limits}`;
    else if (fits) text = `Real airtime: ${provider.provider} tops up ${mum}'s phone a few seconds after the payment arrives. ${limits}`;
    else
      text = `${localAmount > provider.realUpTo ? `This is more than ${formatLocal(provider.realUpTo)}` : "Today's real budget is used up"}, so ${
        provider.fallback ? `${provider.fallback} runs it in its test mode: nothing real is sent` : "nothing would be delivered"
      }. ${limits}`;
  } else if (kind === "bank" && !provider?.connected)
    text = `On this test network the money arrives on ${mum}'s side in Salda, ready to cash out; no real money is paid to a bank. On mainnet the payout goes to the bank account through a licensed partner${provider?.provider ? ` (${provider.provider})` : ""}.`;
  else if (!provider?.provider || !provider.connected)
    text = `The money arrives on ${mum}'s side in Salda, ready to use. Delivering ${what} in this country comes with mainnet${provider?.provider ? `, through ${provider.provider}` : ""}.`;
  else if (provider.testMode) text = `${provider.provider} delivers ${what}, in its test mode: nothing real is sent.`;
  else text = `${provider.provider} delivers ${what} a few seconds after the payment arrives.`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-sand-50 px-4 py-3 text-xs text-ink/60 ring-1 ring-inset ring-sand-200">
      <span>{text}</span>
      {canFill && (
        <button type="button" onClick={onTestValues} className="font-semibold text-moss-700 underline underline-offset-2">
          Use test details
        </button>
      )}
    </div>
  );
}

function DripCard({ salda, state }: { salda: Salda; state: SenderView }) {
  const money = moneyOf(state);
  const { s: send, corridor } = money;
  const [recipient, setRecipient] = useState(corridor.people.mum);
  const [amount, setAmount] = useState(String(corridor.send.dailyDefault));
  const [fast, setFast] = useState(false);
  const daily = Number(amount) || 0;
  const drip = state.drips[0];
  const running = drip?.status === "ACTIVE";
  const available = state.balance?.availableEur;
  const monthEur = money.fromSend(daily) * 30;
  const overBalance = available !== undefined && monthEur > available + 1e-9;

  return (
    <Card>
      <SectionHeading
        icon={Droplets}
        eyebrow="Everyday support"
        title="Daily support"
        description="A little every day instead of one lump sum. Each day is its own small payment, with its own receipt."
        action={drip && <DripStatus drip={drip} />}
      />

      {drip && <DripProgress drip={drip} send={send} />}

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
            <Field label={`Each day (${money.send.symbol})`}>
              <Input
                type="number"
                inputMode="decimal"
                min={corridor.send.dailyMin}
                max={corridor.send.dailyMax}
                step="0.5"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
          </div>
          <div role="radiogroup" aria-label="How often" className="grid grid-cols-2 gap-1 rounded-2xl bg-sand-100 p-1">
            {[
              { fast: false, label: "Once a day" },
              { fast: true, label: "Fast demo", note: "a day every 2 s" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={fast === o.fast}
                onClick={() => setFast(o.fast)}
                className={cx(
                  "rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                  fast === o.fast ? "bg-white text-ink shadow-soft" : "text-ink/55 hover:text-ink"
                )}
              >
                {o.label}
                {o.note && <span className="ml-1 text-xs font-normal text-ink/40">({o.note})</span>}
              </button>
            ))}
          </div>
          <Button
            className="w-full"
            disabled={!!salda.busy || overBalance}
            onClick={() =>
              salda.act(
                {
                  type: "start_drip",
                  recipient,
                  amountEur: money.fromSend(daily),
                  days: 30,
                  intervalMs: fast ? 2000 : DAY_MS,
                },
                "Starting"
              )
            }
          >
            Start 30 days of {send(money.fromSend(daily))} a day for {recipient || "them"}
          </Button>
          {overBalance && (
            <p className="text-xs text-clay-600">
              30 days of this is {send(monthEur)}, and you have {send(available!)} available to send right now.
            </p>
          )}
          <p className="text-xs text-ink/50">
            {fast
              ? "Fast demo: one day passes every 2 seconds, so you can watch the whole month. Every payment is still real."
              : "The first payment goes now, then one a day at this time for 30 days. Stop it whenever you like."}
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

function DripProgress({ drip, send }: { drip: Drip; send: (eur: number) => string }) {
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
        <p className="text-right text-sm tabular-nums text-ink/60">
          Day <strong className="text-ink">{sent.length}</strong> of {drip.days}
          {drip.status === "ACTIVE" && drip.intervalMs === DAY_MS && drip.lastTickAt > 0 && (
            <span className="block text-xs text-ink/45">
              Next:{" "}
              {new Date(drip.lastTickAt + DAY_MS).toLocaleString("en-GB", {
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          {drip.intervalMs !== DAY_MS && <span className="block text-xs text-ink/45">Fast demo</span>}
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
          { v: send(sent.length * drip.amountEur), l: "sent so far" },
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

/** Requests from home that can still be paid, each with a one-tap Pay button. */
function OpenRequests({ salda, state }: { salda: Salda; state: SenderView }) {
  const { s: send, l: local } = moneyOf(state);
  const now = useServerNow(state.now);
  const [paying, setPaying] = useState<string | null>(null);
  const [paid, setPaid] = useState<PublicPaymentRequest | null>(null);
  // Hide the one just paid until the next poll confirms it.
  const open = openRequests(state, now).filter((r) => r.id !== paid?.id);

  async function pay(r: PublicPaymentRequest) {
    setPaying(r.id);
    try {
      const res = await fetch(`/api/request/${r.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pay" }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; view?: RequestView };
      if (!data.ok) return salda.notify(data.error || "Payment failed", "error");
      if (data.view) setPaid(data.view.request);
      salda.notify(`${local(r.amountNgn)} reached ${r.from}${data.view?.request.latencyMs ? ` in ${data.view.request.latencyMs} ms` : ""}`);
    } catch {
      salda.notify("Cannot reach Salda. Check your connection and try again.", "error");
    } finally {
      setPaying(null);
    }
  }

  if (open.length === 0 && !paid) return null;

  return (
    <Card tour="open-requests" className="border-moss-200 ring-4 ring-moss-50">
      <SectionHeading
        icon={Inbox}
        eyebrow="Asked by family"
        title={open.length === 0 ? "All caught up" : open.length === 1 ? `${open[0].from} is asking` : `${open.length} requests from home`}
        description={open.length ? "Pay in one tap, with a receipt for each." : undefined}
      />

      {paid && (
        <div className="mt-5 flex animate-rise items-center gap-3 rounded-2xl border border-moss-200 bg-moss-50 p-4">
          <span className="flex h-10 w-10 shrink-0 animate-pop items-center justify-center rounded-full bg-moss-600 text-white shadow-button">
            <Check className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-moss-900">
              {paid.from} has {local(paid.amountNgn)}
              {purposePhrase(paid.purpose)}
            </p>
            <p className="text-xs text-moss-800/70">
              {send(paid.amountEur)} arrived{paid.latencyMs ? ` in ${paid.latencyMs} ms` : ""}. {paid.from}&apos;s page says Paid.
            </p>
          </div>
          {paid.receiptId && (
            <Link href={`/r/${paid.receiptId}`} className="shrink-0 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-moss-700 shadow-sm ring-1 ring-moss-200 hover:bg-moss-50">
              Receipt
            </Link>
          )}
        </div>
      )}

      {open.length > 0 && (
        <ul className="mt-5 space-y-3">
          {open.map((r) => {
            const Icon = requestIcon(r.purpose);
            return (
              <li key={r.id} className="rounded-2xl border border-sand-200 bg-sand-50/60 p-4">
                <div className="flex items-start gap-3">
                  <span className="relative">
                    <Avatar name={r.from} />
                    <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-moss-600 text-white ring-2 ring-white">
                      <Icon className="h-3 w-3" />
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">
                      {r.from} asked for {local(r.amountNgn)}
                      {purposePhrase(r.purpose)}
                    </p>
                    <p className="mt-0.5 text-sm text-ink/60">
                      About {send(r.amountEur)}
                      {r.note ? <span className="text-ink/50"> · “{r.note}”</span> : null}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-ink/45">
                      <Hourglass className="h-3 w-3" /> Open for {duration(Date.parse(r.expiresAt) - now)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:ml-[52px]">
                  <Button disabled={!!paying || !!salda.busy} onClick={() => pay(r)}>
                    {paying === r.id ? "Paying…" : `Pay ${send(r.amountEur)}`}
                  </Button>
                  <Link href={`/q/${r.id}?from=app`} className={buttonClass("secondary", "md")}>
                    Reply
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Invite: Mum asks with a link instead of a phone call. */
function LetMumAsk({ state }: { state: SenderView }) {
  const { l: local, corridor, local: localCurrency } = moneyOf(state);
  const mum = corridor.people.mum;
  // The asking page in this corridor's world, so the link keeps its currency whichever corridor the app shows
  // later, and addressed to this wallet, so the request reaches this sender from any phone.
  const askPath = `/ask?corridor=${corridor.id}${state.wallet ? `&to=${state.wallet.publicId}` : ""}`;
  const [copied, setCopied] = useState(false);
  const answered = (state.requests ?? []).filter((r) => r.status !== "OPEN").slice(0, 3);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${askPath}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <section data-tour="mum-asks" className="hero-surface relative overflow-hidden rounded-3xl text-white shadow-lift">
      <div aria-hidden className="hero-grid absolute inset-0" />
      <div className="relative p-5 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-200">{mum} asks, you pay</p>
        <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">Let {mum} ask you</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-white/70">
          She opens a simple page, says what it is for and how much in {localCurrency.name}, and sends you the link on
          WhatsApp. You pay in one tap.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link href={askPath} className={cx(buttonClass("light", "md"), "text-sm")}>
            {mum}&apos;s page
          </Link>
          <button
            type="button"
            onClick={copy}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-white/10 px-3 text-sm font-semibold ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
          >
            {copied ? <Check className="h-4 w-4 text-moss-200" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy her link"}
          </button>
        </div>

        {answered.length > 0 && (
          <ul className="mt-5 space-y-1 border-t border-white/10 pt-4">
            {answered.map((r) => {
              const Icon = requestIcon(r.purpose);
              const status = REQUEST_STATUS[r.status];
              return (
                <li key={r.id}>
                  <Link href={`/q/${r.id}?from=app`} className="flex items-center gap-3 rounded-xl px-1.5 py-1.5 transition hover:bg-white/5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                      <Icon className="h-4 w-4 text-moss-200" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {r.from}: {local(r.amountNgn)}
                        {purposePhrase(r.purpose)}
                      </span>
                      <span className="block truncate text-xs text-white/45">{dateTime(r.closedAt ?? r.createdAt)}</span>
                    </span>
                    <span
                      className={cx(
                        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        status.tone === "green" ? "bg-moss-300/20 text-moss-100" : "bg-white/10 text-white/60"
                      )}
                    >
                      {status.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function SourceOption({
  on,
  icon: Icon,
  title,
  hint,
  onClick,
}: {
  on: boolean;
  icon: typeof Wallet;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cx(
        "flex items-center gap-3 rounded-2xl border p-3.5 text-left transition",
        on ? "border-moss-500 bg-moss-50/70 shadow-ring" : "border-sand-200 bg-white hover:border-sand-300 hover:bg-sand-50"
      )}
    >
      <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", on ? "bg-moss-600 text-white" : "bg-sand-100 text-ink/60")}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className={cx("block text-sm font-semibold", on ? "text-moss-800" : "text-ink")}>{title}</span>
        <span className="block truncate text-xs text-ink/50">{hint}</span>
      </span>
    </button>
  );
}
