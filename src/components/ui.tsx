"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ButtonHTMLAttributes, ComponentType, InputHTMLAttributes, ReactNode } from "react";
import { duration } from "@/lib/format";
import type { Mode } from "@/lib/types";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

type IconType = ComponentType<{ className?: string }>;

/**
 * Salda's mark: six shares around one ring, the gold one is this round's turn
 * (Ajo / Esusu / Arisan). Strokes use currentColor; the gold share uses `accent`.
 */
export function SaldaMark({ className, accent = "#E9A23B" }: { className?: string; accent?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeWidth="6" strokeDasharray="16.94 4" transform="rotate(-84 32 32)" />
      <circle cx="32" cy="32" r="20" fill="none" stroke={accent} strokeWidth="6" strokeDasharray="16.94 108.72" transform="rotate(-84 32 32)" />
      <circle cx="32" cy="32" r="5" fill="currentColor" />
    </svg>
  );
}

/** The mark on its green tile, as in the app icon. */
export function SaldaTile({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center",
        light ? "bg-white text-moss-800" : "bg-gradient-to-br from-moss-600 to-moss-800 text-white shadow-button",
        className
      )}
    >
      <SaldaMark className="h-[72%] w-[72%]" accent={light ? "#C98A2B" : "#E9A23B"} />
    </span>
  );
}

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2" aria-label="Salda home">
      <SaldaTile light={light} className="h-8 w-8 rounded-[10px]" />
      <span className={cx("font-display text-xl font-semibold tracking-tight", light ? "text-white" : "text-ink")}>
        Salda
      </span>
    </Link>
  );
}

/** Always visible, so nobody mistakes a simulated payment for a real one. */
export function ModeBadge({ mode, className }: { mode: Mode; className?: string }) {
  const live = mode === "live";
  return (
    <span
      title={
        live
          ? "Payments run on real Fiber Network nodes."
          : "Payments run on a built-in simulator, not on real Fiber nodes."
      }
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ring-1 ring-inset",
        live ? "bg-moss-100 text-moss-800 ring-moss-200" : "bg-gold-100 text-gold-700 ring-gold-400/30",
        className
      )}
    >
      <span className={cx("h-1.5 w-1.5 animate-pulse-dot rounded-full", live ? "bg-moss-500" : "bg-gold-400")} />
      {live ? "LIVE FIBER" : "SIMULATED"}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "light";
  size?: "lg" | "md" | "sm";
};

const BUTTON_VARIANTS = {
  primary:
    "bg-gradient-to-b from-moss-500 to-moss-600 text-white shadow-button hover:from-moss-600 hover:to-moss-700 active:to-moss-800",
  secondary: "border border-sand-300 bg-white text-ink shadow-sm hover:border-sand-300 hover:bg-sand-50",
  ghost: "text-ink/70 hover:bg-sand-100 hover:text-ink",
  danger: "border border-clay-600/25 bg-white text-clay-600 hover:bg-clay-100",
  light: "bg-white text-moss-800 shadow-sm hover:bg-moss-50",
};

const BUTTON_SIZES = {
  lg: "min-h-[54px] rounded-2xl px-6 text-base",
  md: "min-h-[46px] rounded-xl px-4 text-[15px]",
  sm: "min-h-[36px] rounded-lg px-3 text-sm",
};

export function buttonClass(variant: ButtonProps["variant"] = "primary", size: ButtonProps["size"] = "md"): string {
  return cx(
    "inline-flex items-center justify-center gap-2 font-semibold transition duration-150 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
    BUTTON_SIZES[size],
    BUTTON_VARIANTS[variant]
  );
}

export function Button({ variant, size, className, ...rest }: ButtonProps) {
  return <button {...rest} className={cx(buttonClass(variant, size), className)} />;
}

/** `tour` marks the card as a stop on the guided tour (src/components/tour.tsx). */
export function Card({ children, className, tour }: { children: ReactNode; className?: string; tour?: string }) {
  return (
    <section data-tour={tour} className={cx("rounded-3xl border border-sand-200/80 bg-white p-5 shadow-soft sm:p-6", className)}>
      {children}
    </section>
  );
}

/** Eyebrow, title and one line of context at the top of a card. */
export function SectionHeading({
  icon: Icon,
  eyebrow,
  title,
  description,
  action,
  as: Tag = "h2",
}: {
  icon?: IconType;
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  as?: "h2" | "h3";
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3.5">
        {Icon && (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-moss-50 text-moss-700 ring-1 ring-inset ring-moss-100">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-600">{eyebrow}</p>}
          <Tag
            className={cx(
              "font-display font-semibold tracking-tight text-ink",
              Tag === "h2" ? "text-2xl" : "text-lg",
              eyebrow && "mt-0.5"
            )}
          >
            {title}
          </Tag>
          {description && <p className="mt-1 text-sm leading-relaxed text-ink/60">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink/75">{label}</span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-ink/55">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-sand-300 bg-white px-3.5 py-3 text-ink shadow-[inset_0_1px_2px_rgba(15,31,25,0.04)] transition placeholder:text-ink/35 hover:border-sand-300/80 focus:border-moss-500 focus:shadow-ring focus:outline-none";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputClass, props.className)} />;
}

const PILL_TONES = {
  neutral: "bg-sand-100 text-ink/65 ring-sand-200",
  green: "bg-moss-50 text-moss-700 ring-moss-200",
  gold: "bg-gold-100 text-gold-700 ring-gold-400/30",
  red: "bg-clay-100 text-clay-600 ring-clay-600/20",
};

export function Pill({ tone = "neutral", children }: { tone?: keyof typeof PILL_TONES; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        PILL_TONES[tone]
      )}
    >
      {children}
    </span>
  );
}

/** A labelled figure. `tone="dark"` sits on the green hero panels. */
export function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone = "light",
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: IconType;
  tone?: "light" | "dark";
  className?: string;
}) {
  const dark = tone === "dark";
  return (
    <div
      className={cx(
        "rounded-2xl p-4",
        dark ? "bg-white/[0.06] ring-1 ring-inset ring-white/10 backdrop-blur" : "border border-sand-200/80 bg-white shadow-soft",
        className
      )}
    >
      <p className={cx("flex items-center gap-1.5 text-xs font-medium", dark ? "text-white/60" : "text-ink/55")}>
        {Icon && <Icon className={cx("h-3.5 w-3.5", dark ? "text-moss-200" : "text-moss-600")} />}
        {label}
      </p>
      <p className={cx("mt-1.5 text-xl font-semibold tabular-nums tracking-tight", dark ? "text-white" : "text-ink")}>
        {value}
      </p>
      {hint && <p className={cx("mt-0.5 text-xs", dark ? "text-white/50" : "text-ink/50")}>{hint}</p>}
    </div>
  );
}

const AVATAR_TONES = [
  "bg-moss-100 text-moss-800",
  "bg-gold-100 text-gold-700",
  "bg-clay-100 text-clay-600",
  "bg-sand-200 text-ink/75",
];

/** Initials in a circle; the colour is stable for a given name. */
export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const tone = AVATAR_TONES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATAR_TONES.length];
  return (
    <span
      aria-hidden
      className={cx(
        "flex shrink-0 items-center justify-center rounded-full font-semibold ring-2 ring-white",
        size === "sm" && "h-8 w-8 text-xs",
        size === "md" && "h-10 w-10 text-sm",
        size === "lg" && "h-12 w-12 text-base",
        tone,
        className
      )}
    >
      {initials || "?"}
    </span>
  );
}

/** Circular progress, 0 to 1, with anything in the middle. */
export function ProgressRing({
  value,
  size = 132,
  stroke = 10,
  children,
  track = "stroke-white/15",
  bar = "stroke-moss-200",
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  track?: string;
  bar?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={track} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          className={cx(bar, "transition-[stroke-dashoffset] duration-700 ease-out")}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: IconType; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-sand-300 bg-sand-50/60 px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-moss-600 shadow-soft">
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-3 font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-ink/55">{children}</div>}
    </div>
  );
}

/**
 * The current time on the server's clock, ticking every second. Deadlines are
 * set by the server, so counting down against its clock avoids skew.
 */
export function useServerNow(serverNow: number): number {
  const [offset, setOffset] = useState(0);
  const [, setBeat] = useState(0);
  useEffect(() => setOffset(serverNow - Date.now()), [serverNow]);
  useEffect(() => {
    const timer = setInterval(() => setBeat((b) => b + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return Date.now() + offset;
}

export function Countdown({ until, now }: { until: string; now: number }) {
  const left = Date.parse(until) - now;
  return <span className="tabular-nums">{left > 0 ? duration(left) : "0:00"}</span>;
}

export function Toast({ message, tone }: { message: string; tone: "ok" | "error" }) {
  return (
    <div
      role="status"
      className={cx(
        "no-print fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-sm animate-rise items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium shadow-lift md:bottom-6",
        tone === "ok" ? "bg-ink text-white" : "bg-clay-600 text-white"
      )}
    >
      <span className={cx("h-2 w-2 shrink-0 rounded-full", tone === "ok" ? "bg-moss-300" : "bg-white")} />
      {message}
    </div>
  );
}
