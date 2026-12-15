"use client";

import { useState } from "react";
import { Check, Clock, Gift, Lock, PiggyBank, ShieldCheck, Undo2 } from "lucide-react";
import { nextCircleRecipient, YOU_ID } from "@/lib/circle-rotation";
import { moneyOf } from "@/lib/corridors";
import { dateTime } from "@/lib/format";
import type { SenderView } from "@/lib/types";
import { StoryLinks } from "./story-links";
import type { TabId } from "./story";
import { Avatar, Button, Card, Countdown, cx, Pill, ProgressRing, SectionHeading, useServerNow } from "./ui";
import type { Salda } from "./use-salda";

const ROUND_WINDOWS = [
  { sec: 120, label: "2 min", note: "demo", long: "2 minutes" },
  { sec: 86_400, label: "24 hours", long: "24 hours" },
  { sec: 259_200, label: "3 days", long: "3 days" },
];

export function CirclePanel({
  salda,
  state,
  onNavigate,
}: {
  salda: Salda;
  state: SenderView;
  onNavigate: (tab: TabId) => void;
}) {
  const circle = state.circle;
  const { s: send, lOfEur, corridor } = moneyOf(state);
  const now = useServerNow(state.now);
  const recipient = circle.members.find((m) => m.id === circle.recipientId)!;
  const contributors = circle.members.filter((m) => m.id !== circle.recipientId);
  const lockedCount = contributors.filter((m) => circle.locks.some((l) => l.memberId === m.id)).length;
  const pot = circle.contributionEur * contributors.length;
  const collecting = circle.status === "COLLECTING";
  const [windowSec, setWindowSec] = useState(86_400);
  const nextRecipient =
    circle.status === "PAID_OUT" || (!collecting && circle.recipientId === YOU_ID)
      ? circle.members.find((m) => m.id === nextCircleRecipient(circle)) ?? recipient
      : recipient;
  const progress = circle.status === "PAID_OUT" ? 1 : lockedCount / contributors.length;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <Card tour="circle">
          <SectionHeading
            eyebrow={`Family circle · ${corridor.circle.longName}`}
            title={circle.name}
            description={`${circle.members.length} relatives each put in ${send(circle.contributionEur, 0)}. One of them takes the whole pot each round.`}
            action={
              <Pill tone={collecting ? "gold" : circle.status === "PAID_OUT" ? "green" : circle.status === "REFUNDED" ? "red" : "neutral"}>
                {collecting && <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-gold-400" />}
                {collecting
                  ? "Collecting"
                  : circle.status === "PAID_OUT"
                    ? "Paid out"
                    : circle.status === "REFUNDED"
                      ? "Everyone refunded"
                      : "Not started"}
              </Pill>
            }
          />

          <div className="hero-surface relative mt-6 overflow-hidden rounded-3xl p-6 text-white">
            <div aria-hidden className="hero-grid absolute inset-0" />
            <div className="relative flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <ProgressRing value={progress} size={148} stroke={11}>
                <span className="font-display text-4xl font-semibold tabular-nums">
                  {circle.status === "PAID_OUT" ? contributors.length : lockedCount}
                  <span className="text-xl text-white/45">/{contributors.length}</span>
                </span>
                <span className="text-[11px] uppercase tracking-wider text-white/55">locked in</span>
              </ProgressRing>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                <p className="text-xs uppercase tracking-[0.14em] text-white/55">Round {circle.round} goes to</p>
                <p className="mt-1 flex items-center justify-center gap-2 text-2xl font-semibold sm:justify-start">
                  <Gift className="h-5 w-5 text-gold-400" /> {recipient.name}
                  <span className="text-sm font-normal text-white/55">{recipient.city}</span>
                </p>
                <p className="mt-3 font-display text-5xl font-semibold tabular-nums tracking-tight">{send(pot, 0)}</p>
                <p className="text-sm text-white/55">about {lOfEur(pot)}</p>
                {collecting && circle.deadlineAt && (
                  <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm ring-1 ring-inset ring-white/15">
                    <Clock className="h-4 w-4 text-gold-400" />
                    <Countdown until={circle.deadlineAt} now={now} /> left to lock in
                  </p>
                )}
              </div>
            </div>
          </div>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {circle.members.map((m) => {
              const lock = circle.locks.find((l) => l.memberId === m.id);
              const isRecipient = m.id === circle.recipientId;
              const you = m.name === "You";
              return (
                <li
                  key={m.id}
                  className={cx(
                    "flex items-center justify-between gap-3 rounded-2xl border p-4 transition",
                    isRecipient
                      ? "border-gold-400/40 bg-gold-100/40"
                      : lock?.status === "LOCKED" || lock?.status === "RELEASED"
                        ? "border-moss-200 bg-moss-50/50"
                        : "border-sand-200 bg-white"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={m.name} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {m.name}
                        {you && <span className="ml-1.5 text-xs font-normal text-ink/45">({m.city})</span>}
                      </p>
                      <p className="text-xs text-ink/50">{you ? "That is you" : m.city}</p>
                    </div>
                  </div>

                  {isRecipient ? (
                    <Pill tone="gold">
                      <Gift className="h-3 w-3" /> Receives
                    </Pill>
                  ) : lock ? (
                    <Pill tone={lock.status === "REFUNDED" ? "red" : "green"}>
                      {lock.status === "LOCKED" && (
                        <>
                          <Lock className="h-3 w-3" /> Locked in
                        </>
                      )}
                      {lock.status === "RELEASED" && (
                        <>
                          <Check className="h-3 w-3" /> Paid in
                        </>
                      )}
                      {lock.status === "REFUNDED" && "Refunded"}
                    </Pill>
                  ) : collecting ? (
                    <Button
                      size="sm"
                      variant={you ? "primary" : "secondary"}
                      disabled={!!salda.busy}
                      onClick={() => salda.act({ type: "circle_lock", memberId: m.id }, "Locking")}
                    >
                      {you ? `Lock in ${send(circle.contributionEur, 0)}` : "Lock in for them"}
                    </Button>
                  ) : (
                    <span className="text-xs text-ink/40">Waiting</span>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-6">
            {!collecting ? (
              <>
                <div role="radiogroup" aria-label="Time to lock in" className="mb-3 grid grid-cols-3 gap-1 rounded-2xl bg-sand-100 p-1">
                  {ROUND_WINDOWS.map((w) => (
                    <button
                      key={w.sec}
                      type="button"
                      role="radio"
                      aria-checked={windowSec === w.sec}
                      onClick={() => setWindowSec(w.sec)}
                      className={cx(
                        "rounded-xl px-2 py-2.5 text-sm font-semibold transition",
                        windowSec === w.sec ? "bg-white text-ink shadow-soft" : "text-ink/55 hover:text-ink"
                      )}
                    >
                      {w.label}
                      {w.note && <span className="ml-1 text-xs font-normal text-ink/40">({w.note})</span>}
                    </button>
                  ))}
                </div>
                <Button
                  size="lg"
                  className="w-full"
                  disabled={!!salda.busy}
                  onClick={() => salda.act({ type: "circle_start", windowSec }, "Starting")}
                >
                  {circle.status === "PAID_OUT"
                    ? `Start round ${circle.round + 1} for ${nextRecipient.name}`
                    : circle.status === "REFUNDED"
                      ? `Try round ${circle.round} again`
                      : `Start round ${circle.round}`}
                </Button>
                <p className="mt-2 text-center text-xs text-ink/50">
                  Members get {ROUND_WINDOWS.find((w) => w.sec === windowSec)?.long} to lock in. If anyone misses it, everyone gets their money back.
                </p>
              </>
            ) : (
              <Button
                variant="danger"
                size="sm"
                disabled={!!salda.busy}
                onClick={() => salda.act({ type: "circle_cancel" }, "Refunding")}
              >
                Cancel round and refund everyone
              </Button>
            )}
          </div>
        </Card>
      </div>

      <aside className="min-w-0 space-y-6 xl:sticky xl:top-28 xl:self-start">
        <Card className="!p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">The rule</p>
          <p className="mt-2 font-display text-xl font-semibold">All or nothing</p>
          <ul className="mt-3 space-y-3 text-sm text-ink/65">
            <li className="flex gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-moss-600" />
              Each contribution is set aside, not sent.
            </li>
            <li className="flex gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-moss-600" />
              The pot is paid only when everyone is in.
            </li>
            <li className="flex gap-2.5">
              <Undo2 className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
              Miss the deadline and every member gets their money back, so nobody pays for a no-show.
            </li>
          </ul>
        </Card>

        <Card className="!p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Past rounds</p>
          {circle.history.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-ink/50">
              <PiggyBank className="h-4 w-4" /> No rounds finished yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {circle.history.map((h) => (
                <li key={h.closedAt} className="flex items-center justify-between gap-3 rounded-xl bg-sand-50 px-3 py-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={h.recipient} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        Round {h.round} · {h.recipient}
                      </p>
                      <p className="text-xs text-ink/50">{dateTime(h.closedAt)}</p>
                    </div>
                  </div>
                  {h.outcome === "PAID_OUT" ? (
                    <span className="shrink-0 font-semibold tabular-nums text-moss-700">{send(h.potEur, 0)}</span>
                  ) : (
                    <span className="shrink-0 text-ink/50">Refunded</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <StoryLinks current="circle" state={state} onNavigate={onNavigate} />

        <p className="px-1 text-xs leading-relaxed text-ink/45">
          Demo note: this build runs one sending node and one receiving node, so you lock in on behalf of the other
          members here, and every contribution travels from the sending node to the receiving node. For the same reason
          the pot rotates among your relatives and skips you: a round paid to you would only move your own money. In a
          real circle each member pays from their own phone, and you take your turn too.
        </p>
      </aside>
    </div>
  );
}
