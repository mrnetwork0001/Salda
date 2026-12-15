"use client";

import { useRef } from "react";
import { useLive, useLoopClock, useReducedMotion } from "./use-live";

const CYCLE = 10;
const PER_DAY = 0.22;

/** Thirty days of €5, filling in one square at a time: each square is its own payment. */
export function DailyStream() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const t = useLoopClock(useLive(ref) && !reduce, CYCLE, 20);
  const days = reduce ? 19 : Math.min(30, Math.floor(t / PER_DAY));
  const fading = t > 9.4;

  return (
    <div ref={ref} aria-hidden className="mt-6">
      <div className={`grid grid-cols-10 gap-1.5 transition-opacity duration-500 ${fading ? "opacity-30" : "opacity-100"}`}>
        {Array.from({ length: 30 }, (_, i) => {
          const sent = i < days;
          return (
            <span
              key={`${i}-${sent}`}
              className={`flex aspect-square items-center justify-center rounded-md text-[10px] font-semibold ${
                sent ? "animate-pop bg-moss-600 text-white shadow-[0_4px_10px_-4px_rgba(15,107,79,0.6)]" : "bg-sand-200 text-ink/35"
              } ${i === days - 1 && !reduce ? "ring-2 ring-moss-300 ring-offset-1" : ""}`}
            >
              {i + 1}
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-xs">
        <span className="font-semibold text-moss-700 tabular-nums">
          Day {days} of 30 · €{days * 5} sent
        </span>
        <span className="text-ink/45">{days} separate payments</span>
      </div>
    </div>
  );
}
