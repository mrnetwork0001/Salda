"use client";

// "Try to take it early": the builder presses one button, and the receiving node
// (run by Salda in this demo, standing in for the builder's own node) tries to
// claim the held money with a key it guessed. The node checks the key against
// the lock and refuses. A short, honest sequence that ends with the money still
// set aside.

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Check, ChevronDown, Hand, KeyRound, Lock, ShieldCheck, TriangleAlert, X } from "lucide-react";
import { Button, cx } from "@/components/ui";
import { useMoney } from "@/components/use-money";
import type { ClaimAttempt, Milestone, VendorView } from "@/lib/types";

type Phase = "idle" | "asking" | "checking" | "done";

const ASK_MIN_MS = 1400;
const CHECK_MS = 1100;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const short = (hex: string) => (hex.length > 14 ? `${hex.slice(0, 8)}…${hex.slice(-6)}` : hex);

export function EarlyClaim({
  token,
  milestone: m,
  eurNgn,
  mode,
  onUpdated,
  onError,
}: {
  token: string;
  milestone: Milestone;
  eurNgn: number;
  mode: VendorView["mode"];
  onUpdated: (v: VendorView) => void;
  onError: (message: string) => void;
}) {
  const mo = useMoney();
  const [phase, setPhase] = useState<Phase>("idle");
  const [attempt, setAttempt] = useState<ClaimAttempt | null>(null);
  const [readyAt, setReadyAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [tries, setTries] = useState(0);
  const alive = useRef(true);
  const verdict = useRef<HTMLDivElement>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Tick only while a cooldown is running.
  useEffect(() => {
    if (readyAt <= now) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [readyAt, now]);

  // Bring the outcome on screen: on a phone it lands below the fold.
  useEffect(() => {
    if (phase === "done") verdict.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [phase]);

  const coolingMs = Math.max(0, readyAt - now);
  const busy = phase === "asking" || phase === "checking";

  async function tryNow() {
    if (busy || coolingMs > 0) return;
    setAttempt(null);
    setPhase("asking");
    const started = Date.now();
    try {
      const res = await fetch(`/api/vendor/${token}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestoneId: m.id }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        retryInMs?: number;
        attempt?: ClaimAttempt;
        state?: VendorView;
      };
      if (!data.ok || !data.attempt) {
        if (data.retryInMs) {
          setReadyAt(Date.now() + data.retryInMs);
          setNow(Date.now());
        }
        if (alive.current) setPhase(attempt ? "done" : "idle");
        return onError(data.error || "The attempt could not be made");
      }
      await wait(Math.max(0, ASK_MIN_MS - (Date.now() - started)));
      if (!alive.current) return;
      setAttempt(data.attempt);
      setPhase("checking");
      await wait(CHECK_MS);
      if (!alive.current) return;
      setPhase("done");
      setTries((t) => t + 1);
      setReadyAt(Date.now() + data.attempt.cooldownMs);
      setNow(Date.now());
      if (data.state) onUpdated(data.state);
    } catch {
      if (alive.current) setPhase("idle");
      onError("Could not reach Salda. Check your connection and try again.");
    }
  }

  if (phase === "idle") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-sand-50 p-4 ring-1 ring-inset ring-sand-200 sm:flex-row sm:items-center">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-ink/70 shadow-soft ring-1 ring-sand-200">
          <Hand className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">Could you take it before they approve?</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink/55">
            Try it. The receiving node will try to claim the {mo.s(m.amountEur)} right now, without the customer&apos;s
            key.
          </p>
        </div>
        <Button variant="secondary" size="sm" className="shrink-0" onClick={tryNow}>
          <KeyRound className="h-4 w-4" /> Try to take it now
        </Button>
      </div>
    );
  }

  const refused = attempt?.outcome === "refused";
  const accepted = attempt?.outcome === "accepted";
  const stillHeld = attempt?.invoiceStatus === "Received";
  const steps: { label: string; state: "wait" | "run" | "ok" | "no" }[] = [
    {
      label: `Asking the receiving node to claim ${mo.s(m.amountEur)}`,
      state: phase === "asking" ? "run" : "ok",
    },
    {
      label: "Checking your key against the customer's lock",
      state: phase === "asking" ? "wait" : phase === "checking" ? "run" : accepted ? "ok" : "no",
    },
  ];

  return (
    <div
      className={cx(
        "relative overflow-hidden rounded-3xl p-5 text-white shadow-lift sm:p-6",
        accepted ? "bg-clay-600" : "hero-surface"
      )}
      aria-live="polite"
    >
      <style>{`
        @keyframes salda-shake { 0%,100% { transform: translateX(0) } 20% { transform: translateX(-6px) } 40% { transform: translateX(5px) } 60% { transform: translateX(-3px) } 80% { transform: translateX(2px) } }
        @keyframes salda-scan { 0% { transform: translateX(-100%) } 100% { transform: translateX(100%) } }
        .salda-shake { animation: salda-shake 0.45s ease-in-out both }
        .salda-scan { animation: salda-scan 1.1s ease-in-out infinite }
      `}</style>
      {!accepted && <div aria-hidden className="hero-grid absolute inset-0" />}

      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-200">Taking it early</p>
          {tries > 1 && phase === "done" && (
            <span className="text-[11px] font-medium text-white/50">Tried {tries} times · refused every time</span>
          )}
        </div>

        <ol className="mt-4 space-y-3">
          {steps.map((s) => (
            <li key={s.label} className={cx("flex items-center gap-3 transition-opacity", s.state === "wait" && "opacity-35")}>
              <StepDot state={s.state} />
              <span className="text-sm font-medium text-white/90">
                {s.label}
                {s.state === "run" && "…"}
              </span>
            </li>
          ))}
        </ol>

        {phase !== "asking" && attempt && (
          <div className="mt-4 grid animate-rise grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl bg-black/20 p-3 ring-1 ring-inset ring-white/10">
            <Fingerprint label="Key tried" value={attempt.guessHash} />
            <span
              className={cx(
                "flex h-8 w-8 items-center justify-center rounded-full font-display text-lg font-semibold",
                phase === "checking" ? "bg-white/10 text-white/60" : accepted ? "bg-white text-clay-600" : "animate-pop bg-clay-600 text-white"
              )}
              aria-label={phase === "checking" ? "comparing" : accepted ? "matched" : "does not match"}
            >
              {phase === "checking" ? "?" : accepted ? "=" : "≠"}
            </span>
            <Fingerprint label="The lock" value={attempt.paymentHash} align="right" />
            {phase === "checking" && (
              <div aria-hidden className="col-span-3 h-0.5 overflow-hidden rounded-full bg-white/10">
                <div className="salda-scan h-full w-1/3 rounded-full bg-moss-200/80" />
              </div>
            )}
          </div>
        )}

        {phase === "done" && attempt && refused && (
          <div ref={verdict} className="mt-5 animate-rise scroll-mb-6">
            <div className="salda-shake flex items-start gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-clay-600 shadow-button ring-4 ring-clay-600/25">
                <X className="h-6 w-6" strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <p className="font-display text-2xl font-semibold tracking-tight">Refused</p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-moss-200/15 px-2.5 py-1 text-[11px] font-semibold text-moss-100 ring-1 ring-inset ring-moss-200/30">
                    <ShieldCheck className="h-3 w-3" /> Nothing moved
                  </span>
                </div>
                <p className="mt-0.5 text-sm leading-relaxed text-white/75">
                  {attempt.reason === "key_mismatch"
                    ? "Only the customer's key can release this money. A guessed key does not fit the lock."
                    : "The node would not release this money without the customer's approval."}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-inset ring-white/10">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-moss-200/15 text-moss-200">
                <Lock className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-white/55">Still set aside for you</p>
                <p className="text-base font-semibold tabular-nums">
                  {mo.lOfEur(attempt.amountEur)}
                  <span className="text-sm font-normal text-white/55"> · {mo.s(attempt.amountEur)}</span>
                </p>
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-white/55">
              You get it the moment they approve your work. If they cancel, or time runs out first, it goes back to them.
            </p>
          </div>
        )}

        {phase === "done" && attempt && accepted && (
          <div ref={verdict} className="mt-5 flex animate-rise items-start gap-3 rounded-2xl bg-black/20 p-4">
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Critical: the node accepted a guessed key</p>
              <p className="mt-1 text-sm text-white/80">
                This should be impossible and means the lock is not working. The attempt is recorded in the Inspector.
                Please report it.
              </p>
            </div>
          </div>
        )}

        {phase === "done" && attempt && (
          <details className="group mt-4 rounded-2xl bg-black/20 ring-1 ring-inset ring-white/10 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-white/85">
              What happened
              <ChevronDown className="h-4 w-4 text-white/50 transition group-open:rotate-180" />
            </summary>
            <dl className="space-y-2 border-t border-white/10 px-4 py-3 text-xs">
              <Line term="Node that tried">
                {mo.corridor.recipient.city} recipient node
                <span className="text-white/45"> (run by Salda in this demo, standing in for yours)</span>
              </Line>
              <Line term="Asked it">
                <code className="font-mono text-moss-100">{attempt.method}</code>
              </Line>
              <Line term="Key it used">a random 32-byte guess</Line>
              <Line term="Node replied">
                {accepted ? (
                  <span className="text-white">success</span>
                ) : (
                  <>
                    <code className="font-mono text-clay-100">{attempt.nodeMessage}</code>
                  </>
                )}
              </Line>
              {attempt.nodeCode !== undefined && (
                <Line term="Error code">
                  <code className="font-mono">{attempt.nodeCode}</code>
                </Line>
              )}
              <Line term="Lock (payment hash)">
                <code className="font-mono" title={attempt.paymentHash}>
                  {short(attempt.paymentHash)}
                </code>
              </Line>
              <Line term="SHA-256 of key tried">
                <code className="font-mono" title={attempt.guessHash}>
                  {short(attempt.guessHash)}
                </code>
              </Line>
              <Line term="Hold afterwards">
                {attempt.invoiceStatus ? (
                  <>
                    <code className="font-mono">{attempt.invoiceStatus}</code>
                    <span className="text-white/45">
                      {stillHeld ? " (still held)" : ""}
                    </span>
                  </>
                ) : (
                  <span className="text-white/45">could not be read back</span>
                )}
              </Line>
              <Line term="Answered in">{attempt.ms} ms</Line>
              <p className="pt-1 leading-relaxed text-white/45">
                {attempt.mode === "sim"
                  ? "Simulated node. It applies the same check, in the same order and with the same error, as a real Fiber node: the key's SHA-256 must equal the payment hash."
                  : "Answered by a live Fiber node. The key's SHA-256 must equal the payment hash before it will settle."}{" "}
                Even a node changed to skip this check could not take the money: the customer&apos;s side of the
                payment only lets go in exchange for the right key.
              </p>
            </dl>
          </details>
        )}

        {phase === "done" && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="light" size="sm" disabled={coolingMs > 0} onClick={tryNow}>
              {coolingMs > 0 ? `Try again in ${Math.ceil(coolingMs / 1000)} s` : "Try again"}
            </Button>
            <button
              type="button"
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-white/10 px-3 text-sm font-semibold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
              onClick={() => setPhase("idle")}
            >
              Close
            </button>
          </div>
        )}
        {mode === "sim" && phase !== "done" && (
          <p className="mt-4 text-[11px] text-white/45">Simulated payments: no real money is involved.</p>
        )}
      </div>
    </div>
  );
}

function StepDot({ state }: { state: "wait" | "run" | "ok" | "no" }) {
  if (state === "run") {
    return (
      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/15 border-t-moss-200" />
      </span>
    );
  }
  return (
    <span
      className={cx(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
        state === "ok" && "animate-pop bg-moss-200 text-moss-900",
        state === "no" && "animate-pop bg-clay-600 text-white",
        state === "wait" && "border-2 border-white/25"
      )}
    >
      {state === "ok" && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      {state === "no" && <X className="h-3.5 w-3.5" strokeWidth={3} />}
    </span>
  );
}

function Fingerprint({ label, value, align = "left" }: { label: string; value: string; align?: "left" | "right" }) {
  return (
    <div className={cx("min-w-0", align === "right" && "text-right")}>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-white/45">{label}</p>
      <p className="mt-0.5 font-mono text-xs text-white/85" title={value}>
        {value.slice(0, 6)}…{value.slice(-4)}
      </p>
    </div>
  );
}

function Line({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-white/50">{term}</dt>
      <dd className="min-w-0 break-words text-right text-white/85">{children}</dd>
    </div>
  );
}
