"use client";

import { Check, Clock, Gift, Lock, Users } from "lucide-react";
import { dateTime, eur, ngn } from "@/lib/format";
import type { SenderView } from "@/lib/types";
import { Button, Card, Countdown, cx, Pill, useServerNow } from "./ui";
import type { Salda } from "./use-salda";

export function CirclePanel({ salda, state }: { salda: Salda; state: SenderView }) {
  const circle = state.circle;
  const now = useServerNow(state.now);
  const recipient = circle.members.find((m) => m.id === circle.recipientId)!;
  const contributors = circle.members.filter((m) => m.id !== circle.recipientId);
  const lockedCount = contributors.filter((m) => circle.locks.some((l) => l.memberId === m.id)).length;
  const pot = circle.contributionEur * contributors.length;
  const collecting = circle.status === "COLLECTING";
  const nextRecipient =
    circle.status === "PAID_OUT"
      ? circle.members[(circle.members.findIndex((m) => m.id === circle.recipientId) + 1) % circle.members.length]
      : recipient;

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink/50">
              <Users className="h-3.5 w-3.5" /> Savings circle · Ajo / Esusu
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold">{circle.name}</h2>
          </div>
          <Pill tone={collecting ? "gold" : circle.status === "PAID_OUT" ? "green" : circle.status === "REFUNDED" ? "red" : "neutral"}>
            {collecting
              ? "Collecting"
              : circle.status === "PAID_OUT"
                ? "Paid out"
                : circle.status === "REFUNDED"
                  ? "Everyone refunded"
                  : "Not started"}
          </Pill>
        </div>

        <div className="mt-4 rounded-xl bg-moss-800 p-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-white/60">Round {circle.round} goes to</p>
              <p className="mt-0.5 flex items-center gap-2 text-lg font-semibold">
                <Gift className="h-5 w-5 text-moss-200" /> {recipient.name}
                <span className="text-sm font-normal text-white/60">{recipient.city}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="font-display text-2xl font-semibold tabular-nums">{eur(pot, 0)}</p>
              <p className="text-xs text-white/60">{ngn(pot * state.eurNgn)}</p>
            </div>
          </div>

          <div className="mt-4 h-2 rounded-full bg-white/15">
            <div
              className="h-2 rounded-full bg-moss-200 transition-all duration-500"
              style={{ width: `${(lockedCount / contributors.length) * 100}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-sm text-white/75">
            <span>
              {lockedCount} of {contributors.length} members locked in
            </span>
            {collecting && circle.deadlineAt && (
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                <Countdown until={circle.deadlineAt} now={now} /> left
              </span>
            )}
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-ink/65">
          <strong className="text-ink">All or nothing.</strong> Each member&apos;s {eur(circle.contributionEur, 0)} is
          set aside, not sent. The pot is paid only when everyone is in. If someone misses the deadline, every member
          gets their money back, so nobody pays for a no-show.
        </p>

        <ul className="mt-4 space-y-2">
          {circle.members.map((m) => {
            const lock = circle.locks.find((l) => l.memberId === m.id);
            const isRecipient = m.id === circle.recipientId;
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-sand-200 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cx(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      isRecipient ? "bg-gold-100 text-gold-700" : "bg-sand-100 text-ink/70"
                    )}
                  >
                    {m.name[0]}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.name}</p>
                    <p className="text-xs text-ink/55">{m.city}</p>
                  </div>
                </div>

                {isRecipient ? (
                  <Pill tone="gold">Receives this round</Pill>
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
                    variant={m.name === "You" ? "primary" : "secondary"}
                    disabled={!!salda.busy}
                    onClick={() => salda.act({ type: "circle_lock", memberId: m.id }, "Locking")}
                  >
                    {m.name === "You" ? `Lock in ${eur(circle.contributionEur, 0)}` : "Lock in for them"}
                  </Button>
                ) : (
                  <span className="text-xs text-ink/45">Waiting</span>
                )}
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex flex-wrap gap-2">
          {!collecting && (
            <>
              <Button
                className="flex-1"
                disabled={!!salda.busy}
                onClick={() => salda.act({ type: "circle_start", windowSec: 120 }, "Starting")}
              >
                {circle.status === "PAID_OUT"
                  ? `Start round ${circle.round + 1} for ${nextRecipient.name}`
                  : circle.status === "REFUNDED"
                    ? `Try round ${circle.round} again`
                    : `Start round ${circle.round}`}
              </Button>
              <p className="w-full text-xs text-ink/55">Members get 2 minutes to lock in (shortened for the demo).</p>
            </>
          )}
          {collecting && (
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

      {circle.history.length > 0 && (
        <Card>
          <h3 className="font-display text-lg font-semibold">Past rounds</h3>
          <ul className="mt-3 divide-y divide-sand-200">
            {circle.history.map((h) => (
              <li key={h.closedAt} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium">
                    Round {h.round} · {h.recipient}
                  </p>
                  <p className="text-xs text-ink/55">{dateTime(h.closedAt)}</p>
                </div>
                {h.outcome === "PAID_OUT" ? (
                  <span className="font-semibold tabular-nums text-moss-700">{eur(h.potEur, 0)} paid</span>
                ) : (
                  <span className="text-ink/55">Refunded</span>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="px-1 text-xs leading-relaxed text-ink/50">
        Demo note: this build runs one sending node and one receiving node, so you lock in on behalf of the other
        members here, and every contribution travels from the sending node to the receiving node. In a real circle each
        member pays from their own phone.
      </p>
    </div>
  );
}
