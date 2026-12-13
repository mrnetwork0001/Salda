"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { duration } from "@/lib/format";
import type { Mode } from "@/lib/types";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2" aria-label="Salda home">
      <span
        className={cx(
          "flex h-8 w-8 items-center justify-center rounded-[10px] font-display text-lg font-semibold",
          light ? "bg-white text-moss-800" : "bg-moss-700 text-white"
        )}
      >
        S
      </span>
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide",
        live ? "bg-moss-100 text-moss-800" : "bg-gold-100 text-gold-700",
        className
      )}
    >
      <span className={cx("h-1.5 w-1.5 rounded-full", live ? "bg-moss-500" : "bg-gold-400")} />
      {live ? "LIVE FIBER" : "SIMULATED"}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "md" | "sm";
};

const BUTTON_VARIANTS = {
  primary: "bg-moss-600 text-white hover:bg-moss-700 active:bg-moss-800",
  secondary: "border border-sand-300 bg-white text-ink hover:bg-sand-50",
  ghost: "text-ink/70 hover:bg-sand-100",
  danger: "border border-clay-600/30 bg-white text-clay-600 hover:bg-clay-100",
};

export function buttonClass(variant: ButtonProps["variant"] = "primary", size: ButtonProps["size"] = "md"): string {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
    size === "md" ? "min-h-[46px] px-4 text-[15px]" : "min-h-[36px] px-3 text-sm",
    BUTTON_VARIANTS[variant]
  );
}

export function Button({ variant, size, className, ...rest }: ButtonProps) {
  return <button {...rest} className={cx(buttonClass(variant, size), className)} />;
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-2xl border border-sand-200 bg-white p-5 shadow-card", className)}>{children}</section>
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
      <span className="text-sm font-medium text-ink/80">{label}</span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="mt-1.5 block text-xs text-ink/55">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-sand-300 bg-white px-3.5 py-2.5 text-ink placeholder:text-ink/35 focus:border-moss-600 focus:outline-none";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputClass, props.className)} />;
}

const PILL_TONES = {
  neutral: "bg-sand-100 text-ink/70",
  green: "bg-moss-100 text-moss-800",
  gold: "bg-gold-100 text-gold-700",
  red: "bg-clay-100 text-clay-600",
};

export function Pill({ tone = "neutral", children }: { tone?: keyof typeof PILL_TONES; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", PILL_TONES[tone])}>
      {children}
    </span>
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
        "no-print fixed inset-x-4 bottom-24 z-50 mx-auto max-w-sm animate-rise rounded-xl px-4 py-3 text-sm font-medium shadow-lift sm:bottom-6",
        tone === "ok" ? "bg-ink text-white" : "bg-clay-600 text-white"
      )}
    >
      {message}
    </div>
  );
}
