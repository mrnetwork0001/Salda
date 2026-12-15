"use client";

import { CORRIDOR_IDS, CORRIDORS, type CorridorId } from "@/lib/corridors";
import { cx } from "./ui";

/**
 * Two-way segmented control: Europe → Nigeria or Malaysia → Indonesia. Each corridor is its own demo world, so
 * switching swaps the cast, the currencies and the history together. `compact` shows flags only (phones).
 */
export function CorridorSwitch({
  value,
  onChange,
  busy,
  compact = false,
  tone = "light",
  className,
}: {
  value: CorridorId;
  onChange: (id: CorridorId) => void;
  busy?: boolean;
  compact?: boolean;
  tone?: "light" | "dark";
  className?: string;
}) {
  const index = Math.max(0, CORRIDOR_IDS.indexOf(value));
  const dark = tone === "dark";

  return (
    <div
      role="radiogroup"
      aria-label="Corridor"
      className={cx(
        "relative grid grid-cols-2 rounded-full p-1 ring-1 ring-inset",
        dark ? "bg-white/10 ring-white/15" : "bg-sand-100/80 ring-sand-200",
        busy && "opacity-70",
        className
      )}
    >
      <span
        aria-hidden
        className={cx(
          "absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full shadow-sm transition-transform duration-300 ease-out",
          dark ? "bg-white" : "bg-white ring-1 ring-sand-200"
        )}
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {CORRIDOR_IDS.map((id) => {
        const c = CORRIDORS[id];
        const on = id === value;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={busy}
            title={`${c.label}: ${c.sender.city} to ${c.recipient.city}, ${c.sender.currency.code} to ${c.recipient.currency.code}`}
            onClick={() => !on && onChange(id)}
            className={cx(
              "relative z-[1] flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors",
              compact ? "h-8 px-2.5 text-[11px]" : "h-7 px-3 text-xs",
              on ? (dark ? "text-moss-800" : "text-ink") : dark ? "text-white/65 hover:text-white" : "text-ink/50 hover:text-ink"
            )}
          >
            <span aria-hidden className={cx("flex gap-px text-[15px] leading-none", !on && "opacity-75 saturate-50")}>
              <span>{c.sender.flag}</span>
              <span>{c.recipient.flag}</span>
            </span>
            <span className="tabular-nums tracking-wide">
              <span className="sr-only">{c.label}, </span>
              {compact ? c.short.replace(" → ", "–") : `${c.sender.currency.code}–${c.recipient.currency.code}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
