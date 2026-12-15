"use client";

import { useRef } from "react";
import { Check, Clock, Gift, Lock, RotateCcw } from "lucide-react";
import { useLive, useLoopClock, useReducedMotion } from "./use-live";

const MEMBERS = [
  { name: "You", city: "Milan" },
  { name: "Tunde A.", city: "Rome" },
  { name: "Damilola K.", city: "Berlin" },
];
const CYCLE = 18;

/**
 * A savings-circle round, played twice in a loop: once where everyone locks in and the pot is paid, once where one
 * member misses the deadline and everybody is refunded. That second half is the point: it cannot half-fail.
 */
export function CircleDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const t = useLoopClock(useLive(ref) && !reduce, CYCLE, 20);

  const refundRound = t >= 9;
  const local = refundRound ? t - 9 : t;
  const lockTimes = refundRound ? [1, 2.2, Infinity] : [1, 2.2, 3.4];
  const locked = lockTimes.filter((s) => local >= s).length;
  const paid = !refundRound && local >= 4.2;
  const refunded = refundRound && local >= 4.8;
  const deadlineLeft = Math.max(0, 4.6 - local);
  const fading = local > 8.5;
  const staticView = reduce;

  return (
    <div ref={ref} aria-hidden className={`mt-6 transition-opacity duration-500 ${fading ? "opacity-0" : "opacity-100"}`}>
      <div className="flex items-center justify-between rounded-xl bg-ink/[0.03] px-4 py-2.5 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-medium">
          <Gift className="h-4 w-4 shrink-0 text-gold-700" />
          <span className="truncate">
            Round goes to <strong>Amaka O.</strong>
            <span className="hidden text-ink/45 sm:inline"> · Lagos</span>
          </span>
        </span>
        <span className="font-semibold tabular-nums">€75</span>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand-200">
        <div
          className={`h-full rounded-full transition-all duration-500 ${refunded ? "bg-clay-600/60" : "bg-moss-500"}`}
          style={{ width: `${((staticView ? 2 : locked) / 3) * 100}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-ink/55">
        <span>{staticView ? 2 : locked} of 3 locked in</span>
        {refundRound && !refunded && (
          <span className="flex items-center gap-1 tabular-nums text-clay-600">
            <Clock className="h-3 w-3" /> closes in 0:0{Math.ceil(deadlineLeft)}
          </span>
        )}
      </div>

      <ul className="mt-3 space-y-2">
        {MEMBERS.map((m, i) => {
          const isIn = staticView ? i < 2 : local >= lockTimes[i]!;
          const state = refunded ? "refunded" : paid ? "paid" : isIn ? "in" : "waiting";
          return (
            <li key={m.name} className="flex items-center justify-between rounded-xl border border-sand-200 bg-white px-4 py-2.5">
              <span className="text-sm font-medium">
                {m.name} <span className="font-normal text-ink/50">· {m.city}</span>
              </span>
              <span
                key={state}
                className={`chip-pop inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  state === "in"
                    ? "bg-moss-100 text-moss-800"
                    : state === "paid"
                      ? "bg-moss-600 text-white"
                      : state === "refunded"
                        ? "bg-clay-100 text-clay-600"
                        : "bg-sand-100 text-ink/55"
                }`}
              >
                {state === "in" && <Lock className="h-3 w-3" />}
                {state === "paid" && <Check className="h-3 w-3" />}
                {state === "refunded" && <RotateCcw className="h-3 w-3" />}
                {state === "in" ? "Locked in" : state === "paid" ? "Paid in" : state === "refunded" ? "Refunded €25" : "Waiting"}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 h-11">
        {paid && (
          <p className="chip-pop flex h-full items-center justify-center gap-2 rounded-xl bg-moss-600 text-sm font-semibold text-white">
            <Check className="h-4 w-4" /> Everyone is in. €75 paid to Amaka.
          </p>
        )}
        {refunded && (
          <p className="chip-pop flex h-full items-center justify-center gap-2 rounded-xl bg-clay-100 text-sm font-semibold text-clay-600">
            <RotateCcw className="h-4 w-4" /> Damilola missed the deadline. Everyone got their €25 back.
          </p>
        )}
      </div>
    </div>
  );
}
