"use client";

import Link from "next/link";
import { Clock3, Gauge, Lock, Receipt as ReceiptIcon, Send, ShieldCheck, Sparkles, Users, Zap } from "lucide-react";
import { moneyOf, rateSourceLine, rateWord } from "@/lib/corridors";
import { dateTime } from "@/lib/format";
import type { SenderView } from "@/lib/types";
import { GOALS, goalBlurb, goalOf, goalTotals, nextSteps, type GoalId, type TabId } from "./story";
import { Avatar, Card, cx, SectionHeading, Stat, useServerNow } from "./ui";

/**
 * Home: the story in one screen. Who you look after, the three family goals, what needs you next across all of
 * them, and where the money has gone. Every card leads into the section that does the work.
 */
export function HomePanel({ state, onNavigate }: { state: SenderView; onNavigate: (tab: TabId) => void }) {
  const now = useServerNow(state.now);
  const steps = nextSteps(state, now);
  const totals = goalTotals(state);

  return (
    <div className="space-y-6">
      <WalletHero state={state} onNavigate={onNavigate} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-6">
          <Card tour="home-goals">
            <SectionHeading
              eyebrow="Your family at home"
              title="Three ways you look after them"
              description="Everything you send belongs to one of these. Tap one to carry on."
            />
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              <GoalCard id="everyday" state={state} total={totals.everyday} onNavigate={onNavigate} />
              <GoalCard id="project" state={state} total={totals.project} onNavigate={onNavigate} />
              <GoalCard id="circle" state={state} total={totals.circle} onNavigate={onNavigate} />
            </div>
          </Card>

          <Card tour="home-next">
            <SectionHeading
              eyebrow="Up next"
              title="What needs you"
              description="Across all three goals, most urgent first."
            />
            <ol className="mt-5 space-y-2.5">
              {steps.slice(0, 5).map((s) => {
                const goal = GOALS[s.goal];
                const Icon = s.icon;
                const rowClass = cx(
                  "group flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition hover:-translate-y-px hover:shadow-soft",
                  s.urgency === "now" ? "border-moss-200 bg-moss-50/60" : "border-sand-200 bg-white"
                );
                const inner = (
                  <>
                    <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", goal.swatch.bg, goal.swatch.fg)}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{s.title}</span>
                        {s.urgency === "now" && (
                          <span className="rounded-full bg-moss-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                            Your move
                          </span>
                        )}
                        {s.urgency === "waiting" && (
                          <span className="rounded-full bg-sand-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink/55">
                            In progress
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-sm text-ink/60">{s.body}</span>
                      <span className="mt-1 block text-xs font-medium text-ink/40">{goal.title}</span>
                      {s.href && (
                        <span className="mt-3 flex h-10 items-center justify-center rounded-xl bg-gradient-to-b from-moss-500 to-moss-600 text-sm font-semibold text-white shadow-button sm:hidden">
                          {s.cta}
                        </span>
                      )}
                    </span>
                    <span
                      className={cx(
                        "hidden shrink-0 rounded-xl px-3 py-2 text-sm font-semibold transition sm:inline-flex",
                        s.href
                          ? "bg-gradient-to-b from-moss-500 to-moss-600 text-white shadow-button group-hover:to-moss-700"
                          : "border border-sand-200 bg-white text-moss-700 group-hover:border-moss-200 group-hover:bg-moss-50"
                      )}
                    >
                      {s.cta}
                    </span>
                  </>
                );
                return (
                  <li key={s.id}>
                    {s.href ? (
                      <Link href={s.href} className={rowClass}>
                        {inner}
                      </Link>
                    ) : (
                      <button type="button" onClick={() => onNavigate(s.tab)} className={rowClass}>
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          <PeopleCard state={state} onNavigate={onNavigate} />
          <WhereItWent state={state} totals={totals} onNavigate={onNavigate} />
        </aside>
      </div>
    </div>
  );
}

/** The balance, at a glance, with the three ways to use it. */
export function WalletHero({ state, onNavigate }: { state: SenderView; onNavigate: (tab: TabId) => void }) {
  const { s: send, l: local, fee, rate, corridor } = moneyOf(state);
  const available = state.balance ? send(state.balance.availableEur) : "–";
  const [whole, cents] = available.includes(".") ? available.split(".") : [available, ""];
  const sent = state.receipts.reduce((sum, r) => sum + r.amountEur, 0);
  const average = state.receipts.length
    ? Math.round(state.receipts.reduce((sum, r) => sum + r.latencyMs, 0) / state.receipts.length)
    : 0;

  return (
    <section className="hero-surface relative overflow-hidden rounded-[28px] text-white shadow-lift">
      <div aria-hidden className="hero-grid absolute inset-0" />
      <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <p className="text-sm text-white/65">Available to send</p>
          <p className="mt-1 font-display text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl">
            {whole}
            {cents && <span className="text-white/45">.{cents}</span>}
          </p>
          <p className="mt-2 text-sm text-white/65">
            {state.balance ? `about ${local(state.balance.availableEur * state.eurNgn)} at home` : "Balance unavailable"}
            <span className="text-white/35">
              {" "}
              · <span className="whitespace-nowrap" title={rateSourceLine(state.rate)}>{rate}, {rateWord(state.rate)}</span>
            </span>
          </p>
          {state.balance && state.balance.lockedEur > 0 && (
            <button
              type="button"
              onClick={() => onNavigate("protected")}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
            >
              <Lock className="h-3.5 w-3.5 text-moss-200" />
              {send(state.balance.lockedEur)} set aside, waiting for approval
            </button>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            <HeroAction icon={Send} label="Send money" onClick={() => onNavigate("send")} primary />
            <HeroAction icon={ShieldCheck} label="Protect a payment" onClick={() => onNavigate("protected")} />
            <HeroAction icon={Users} label="Family circle" onClick={() => onNavigate("circle")} />
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3">
          <Stat tone="dark" icon={ReceiptIcon} label="Sent home so far" value={send(sent)} hint={`${state.receipts.length} payments`} />
          <Stat tone="dark" icon={Lock} label="Set aside" value={send(state.balance?.lockedEur ?? 0)} hint="Released only by you" />
          <Stat tone="dark" icon={Zap} label="Average arrival" value={average ? `${average} ms` : "–"} hint={`From ${corridor.sender.city} to ${corridor.recipient.city}`} />
          <Stat tone="dark" icon={Gauge} label="Network fees paid" value={fee(state.receipts.reduce((s, r) => s + r.feeEur, 0))} hint="Across every payment" />
        </dl>
      </div>
      {state.mode === "sim" ? (
        <p className="relative border-t border-white/10 px-6 py-2.5 text-xs text-white/50 sm:px-8">
          Demo money. This is a simulated balance, not real funds.
          {state.rate?.live && state.rate.provider === "ExchangeRate-API" && <RatesCredit />}
        </p>
      ) : (
        state.wallet && (
          <p className="relative border-t border-white/10 px-6 py-2.5 text-xs text-white/50 sm:px-8">
            Test money: {send(state.wallet.allowanceEur, 0)} of testnet CKB that Salda holds for this browser so you can try it.
            Every payment is a real Fiber Network payment; the money has no cash value. To pay from a key only you hold,
            use Your own wallet.
            {state.rate?.live && state.rate.provider === "ExchangeRate-API" && <RatesCredit />}
          </p>
        )
      )}
    </section>
  );
}

function HeroAction({
  icon: Icon,
  label,
  onClick,
  primary,
}: {
  icon: typeof Send;
  label: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.98]",
        primary ? "bg-white text-moss-800 shadow-sm hover:bg-moss-50" : "bg-white/10 text-white ring-1 ring-inset ring-white/15 hover:bg-white/15"
      )}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function GoalCard({
  id,
  state,
  total,
  onNavigate,
}: {
  id: GoalId;
  state: SenderView;
  total: { eur: number; count: number };
  onNavigate: (tab: TabId) => void;
}) {
  const goal = GOALS[id];
  const Icon = goal.icon;
  const { s: send } = moneyOf(state);

  // One line of progress that means something for each goal.
  let progress = 0;
  let line = "";
  if (id === "everyday") {
    const drip = state.drips[0];
    const days = drip ? drip.ticks.filter((t) => t.ok).length : 0;
    progress = drip ? days / drip.days : 0;
    line = drip ? `Daily support: day ${days} of ${drip.days}` : "No daily support yet";
  } else if (id === "project") {
    const all = state.projects.flatMap((p) => p.milestones);
    const paid = all.filter((m) => m.status === "RELEASED").reduce((s, m) => s + m.amountEur, 0);
    const of = all.reduce((s, m) => s + m.amountEur, 0);
    progress = of ? paid / of : 0;
    line = of ? `${send(paid, 0)} of ${send(of, 0)} paid to builders` : "No job yet";
  } else {
    const c = state.circle;
    const contributors = c.members.filter((m) => m.id !== c.recipientId);
    const locked = contributors.filter((m) => c.locks.some((l) => l.memberId === m.id)).length;
    progress = c.status === "COLLECTING" ? locked / contributors.length : c.status === "PAID_OUT" ? 1 : 0;
    const paidOut = c.history.filter((h) => h.outcome === "PAID_OUT").length;
    line =
      c.status === "COLLECTING"
        ? `Round ${c.round}: ${locked} of ${contributors.length} in`
        : `${paidOut} ${paidOut === 1 ? "round" : "rounds"} paid out`;
  }

  return (
    <button
      type="button"
      onClick={() => onNavigate(goal.tab)}
      className="group flex flex-col rounded-2xl border border-sand-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-sand-300 hover:shadow-soft"
    >
      <span className={cx("flex h-10 w-10 items-center justify-center rounded-xl", goal.swatch.bg, goal.swatch.fg)}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="mt-3 font-semibold text-ink">{goal.title}</span>
      <span className="mt-0.5 text-xs leading-relaxed text-ink/55">{goalBlurb(id, state.corridor)}</span>
      <span className="mt-4 font-display text-2xl font-semibold tabular-nums">{send(total.eur, 0)}</span>
      <span className="text-xs text-ink/50">
        {total.count} {total.count === 1 ? "payment" : "payments"}
      </span>
      <span className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand-100">
        <span
          className={cx("block h-full rounded-full transition-all duration-700", goal.swatch.bar)}
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </span>
      <span className="mt-1.5 text-xs text-ink/55">{line}</span>
    </button>
  );
}

/** The cast: the same people appear in every section. */
function PeopleCard({ state, onNavigate }: { state: SenderView; onNavigate: (tab: TabId) => void }) {
  const drip = state.drips[0];
  // Builders with a job still open come first; the list stays short so the card reads as a cast, not a log.
  const open = (p: SenderView["projects"][number]) => p.milestones.some((m) => m.status !== "RELEASED" && m.status !== "REFUNDED");
  const vendors = [...new Set([...state.projects.filter(open), ...state.projects].map((p) => p.vendor))].slice(0, 2);
  const relatives = state.circle.members.filter((m) => m.name !== "You");
  const { corridor } = moneyOf(state);

  const people: { name: string; role: string; where: string; tab: TabId }[] = [
    { name: drip?.recipient ?? corridor.people.mum, role: "Bills and daily support", where: corridor.recipient.city, tab: "send" },
    ...vendors.map((v) => ({ name: v, role: "Building the house", where: corridor.people.builder.area, tab: "protected" as TabId })),
    ...relatives.map((m) => ({ name: m.name, role: "Demo member of your family circle", where: m.city, tab: "circle" as TabId })),
  ];

  return (
    <Card>
      <SectionHeading as="h3" eyebrow="Your people" title="Who you look after" />
      <ul className="mt-4 space-y-1">
        {people.map((p) => (
          <li key={`${p.name}-${p.tab}`}>
            <button
              type="button"
              onClick={() => onNavigate(p.tab)}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-sand-50"
            >
              <Avatar name={p.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-ink/55">{p.role}</span>
              </span>
              <span className="shrink-0 text-xs text-ink/45">{p.where}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function WhereItWent({
  state,
  totals,
  onNavigate,
}: {
  state: SenderView;
  totals: Record<GoalId, { eur: number; count: number }>;
  onNavigate: (tab: TabId) => void;
}) {
  const { s: send } = moneyOf(state);
  const sum = totals.everyday.eur + totals.project.eur + totals.circle.eur;
  const recent = state.receipts.slice(0, 4);

  return (
    <Card>
      <SectionHeading
        as="h3"
        eyebrow="Where it went"
        title={sum ? send(sum) : "Nothing sent yet"}
        action={
          <button type="button" onClick={() => onNavigate("activity")} className="text-sm font-semibold text-moss-700 hover:underline">
            All activity
          </button>
        }
      />
      <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-sand-100">
        {(["everyday", "project", "circle"] as GoalId[]).map((id) =>
          totals[id].eur > 0 ? (
            <span
              key={id}
              className={cx("h-full transition-all duration-700", GOALS[id].swatch.bar)}
              style={{ width: `${(totals[id].eur / sum) * 100}%` }}
              title={`${GOALS[id].title}: ${send(totals[id].eur)}`}
            />
          ) : null
        )}
      </div>
      <ul className="mt-3 space-y-1.5">
        {(["everyday", "project", "circle"] as GoalId[]).map((id) => (
          <li key={id} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-ink/65">
              <span className={cx("h-2.5 w-2.5 rounded-full", GOALS[id].swatch.bar)} />
              {GOALS[id].title}
            </span>
            <span className="font-semibold tabular-nums">{send(totals[id].eur)}</span>
          </li>
        ))}
      </ul>

      {recent.length > 0 ? (
        <ul className="mt-5 space-y-1 border-t border-sand-100 pt-4">
          {recent.map((r) => {
            const g = goalOf(r.kind);
            const Icon = g.icon;
            return (
              <li key={r.id}>
                <Link href={`/r/${r.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-sand-50">
                  <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", g.swatch.bg, g.swatch.fg)}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.title}</span>
                    <span className="block truncate text-xs text-ink/50">
                      {r.counterparty} · {dateTime(r.settledAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{send(r.amountEur)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-5 flex items-center gap-2 border-t border-sand-100 pt-4 text-sm text-ink/55">
          <Sparkles className="h-4 w-4 text-gold-400" /> Your first payment will show up here with its receipt.
        </p>
      )}
      <p className="mt-3 flex items-center gap-1.5 text-xs text-ink/45">
        <Clock3 className="h-3.5 w-3.5" /> Every payment has a receipt anyone can check.
      </p>
    </Card>
  );
}

/** The rate provider's terms ask for this credit wherever its rates are shown. */
function RatesCredit() {
  return (
    <>
      {" "}
      <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="underline decoration-white/30 underline-offset-2 hover:text-white/80">
        Rates By Exchange Rate API
      </a>
    </>
  );
}
