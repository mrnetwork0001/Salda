"use client";

import { useRef } from "react";
import type { ComponentType } from "react";
import { Camera, Check, Clock, Droplets, Lock, ShieldCheck, Users, Zap } from "lucide-react";
import { useLive, useLoopClock, useReducedMotion } from "./use-live";

const CYCLE = 14;
/** An example rate near the live one (about ₦1,460 to the euro in Dec 2026). The app itself uses live rates. */
const RATE = 1460;

type Phase = "proof" | "paid" | "held";
function phaseAt(t: number): Phase {
  if (t < 4.9) return "proof";
  if (t < 9.3) return "paid";
  return "held";
}

const naira = (eur: number) => "₦" + Math.round(eur * RATE).toLocaleString("en-GB");
const euro = (n: number) => "€" + n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * The hero's phone, playing the product's central moment on a loop: the builder's proof arrives, you approve and he
 * is paid, then the next stage is set aside. Runs only while on screen; holds still under reduced motion.
 */
export function LivePhone() {
  const wrap = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const live = useLive(wrap);
  const t = useLoopClock(live && !reduce, CYCLE);
  const phase = phaseAt(t);

  const pressingApprove = t >= 4.2 && t < 4.9;
  const pressingSetAside = t >= 8.6 && t < 9.3;
  const fadingOut = t > 13.4;
  const heldFor = Math.max(0, t - 9.3);
  const available = phase === "held" ? 345.85 - 90 * Math.min(1, heldFor / 0.8) : 345.85;
  const setAside = phase === "proof" ? 150 : phase === "held" ? 90 : 0;

  const onMove = (e: React.PointerEvent) => {
    if (reduce || e.pointerType !== "mouse" || !tilt.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    tilt.current.style.setProperty("--ry", `${(x * 10).toFixed(2)}deg`);
    tilt.current.style.setProperty("--rx", `${(-y * 8).toFixed(2)}deg`);
  };
  const onLeave = () => {
    tilt.current?.style.setProperty("--ry", "0deg");
    tilt.current?.style.setProperty("--rx", "0deg");
  };

  const topChip = {
    proof: { icon: Zap, title: "€4.00 arrived", sub: "Electricity · Lagos" },
    paid: { icon: Check, title: `Chinedu was paid ${naira(150)}`, sub: "Materials delivered · approved by you" },
    held: { icon: Lock, title: "€90.00 set aside", sub: "He can see it. He cannot touch it." },
  }[phase];
  const bottomChip =
    t < 7
      ? { icon: Droplets, title: "€5.00 daily support", sub: "Day 19 of 30 · to Mum" }
      : { icon: Users, title: "Tunde locked in €25", sub: "Family circle · round 3" };

  return (
    <div ref={wrap} className="relative mx-auto w-full max-w-[380px]" onPointerMove={onMove} onPointerLeave={onLeave} aria-hidden>
      <Chip key={`top-${phase}`} {...topChip} className="-left-14 -top-8 rotate-[-4deg]" />
      <Chip key={`bottom-${t < 7}`} {...bottomChip} className="-right-16 bottom-10 rotate-[3deg]" />

      <div className="phone-float relative">
        <div className="phone-shadow" />
        <div ref={tilt} className="phone-tilt">
          <div className="relative rounded-[2.4rem] bg-ink p-2.5 shadow-lift ring-1 ring-black/5">
            <div className="phone-glass rounded-[2.4rem]" />
            <div className="relative overflow-hidden rounded-[1.9rem] bg-paper">
              <div className="flex items-center justify-between bg-moss-800 px-5 pt-3 text-[10px] font-semibold text-white/70">
                <span>9:41</span>
                <span className="h-4 w-16 rounded-full bg-ink" />
                <span>Salda</span>
              </div>
              <div className={`transition-opacity duration-500 ${fadingOut ? "opacity-0" : "opacity-100"}`}>
                <div className="bg-moss-800 px-5 pb-5 pt-4 text-white">
                  <p className="text-xs text-white/60">Available to send</p>
                  <p className="font-display text-3xl font-semibold tabular-nums">{euro(available)}</p>
                  <p key={`pill-${phase}`} className="stage-swap mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px]">
                    <ShieldCheck className="h-3 w-3 text-moss-200" />
                    {setAside ? `${euro(setAside)} set aside in protected payments` : "Nothing set aside right now"}
                  </p>
                </div>

                <div className="h-[372px] space-y-3 p-4">
                  <div>
                    <p className="font-display text-[15px] font-semibold leading-snug">New roof, family house in Lekki</p>
                    <p className="text-xs text-ink/55">Chinedu Building Supplies</p>
                  </div>

                  {phase === "proof" ? (
                    <div className="rounded-xl border border-moss-200 bg-moss-50/70 p-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-sm font-medium">1 · Materials delivered</p>
                          <p className="text-xs text-ink/55">
                            {euro(150)} · {naira(150)}
                          </p>
                        </div>
                        <span className="rounded-full bg-moss-100 px-2 py-0.5 text-[10px] font-semibold text-moss-800">Proof received</span>
                      </div>
                      <div className="mt-2.5 flex h-20 items-end overflow-hidden rounded-lg bg-gradient-to-br from-sand-300 via-gold-100 to-moss-200 p-2">
                        <span className="chip-pop inline-flex items-center gap-1 rounded-md bg-white/85 px-2 py-1 text-[10px] font-medium">
                          <Camera className="h-3 w-3" /> 40 roofing sheets on site
                        </span>
                      </div>
                      <p className="mt-2.5 flex items-center gap-1 text-[11px] text-ink/60">
                        <Clock className="h-3 w-3" /> Returns to you in{" "}
                        <strong className="tabular-nums text-ink">{mmss(21 * 60 + 48 - t)}</strong> unless you approve
                      </p>
                      <div className="mt-2.5 flex gap-2">
                        <span
                          key={pressingApprove ? "pressing" : "idle"}
                          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-moss-600 py-2 text-xs font-semibold text-white ${pressingApprove ? "press" : ""}`}
                        >
                          <Check className="h-3.5 w-3.5" /> Approve and pay
                        </span>
                        <span className="rounded-lg border border-clay-600/30 px-3 py-2 text-xs font-semibold text-clay-600">Cancel</span>
                      </div>
                    </div>
                  ) : (
                    <div key="paid-row" className="stage-swap flex items-center justify-between rounded-xl border border-sand-200 bg-white p-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-moss-600 text-white">
                          <svg viewBox="0 0 24 24" className="check-draw h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          </svg>
                        </span>
                        <div>
                          <p className="text-sm font-medium">Materials delivered</p>
                          <p className="text-[11px] text-ink/55">Paid · arrived in under a second</p>
                        </div>
                      </div>
                      <span className="rounded-full bg-moss-100 px-2 py-0.5 text-[10px] font-semibold text-moss-800">Paid</span>
                    </div>
                  )}

                  {phase === "proof" && (
                    <div className="flex items-center justify-between rounded-xl border border-sand-200 bg-white p-3 opacity-60">
                      <p className="text-sm font-medium">2 · Labour: roof fitted</p>
                      <p className="text-xs text-ink/55">{euro(90)}</p>
                    </div>
                  )}

                  {phase === "paid" && (
                    <div key="ready" className="stage-swap rounded-xl border border-sand-200 bg-white p-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-sm font-medium">2 · Labour: roof fitted</p>
                          <p className="text-xs text-ink/55">
                            {euro(90)} · {naira(90)}
                          </p>
                        </div>
                        <span className="rounded-full bg-sand-100 px-2 py-0.5 text-[10px] font-semibold text-ink/60">Next</span>
                      </div>
                      <span
                        key={pressingSetAside ? "pressing" : "idle"}
                        className={`mt-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-moss-600 py-2 text-xs font-semibold text-white ${pressingSetAside ? "press" : ""}`}
                      >
                        <Lock className="h-3.5 w-3.5" /> Set aside {euro(90)}
                      </span>
                    </div>
                  )}

                  {phase === "held" && (
                    <div key="held" className="stage-swap rounded-xl border border-gold-400/40 bg-gold-100/50 p-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-sm font-medium">2 · Labour: roof fitted</p>
                          <p className="text-xs text-ink/55">
                            {euro(90)} · {naira(90)}
                          </p>
                        </div>
                        <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-semibold text-gold-700">Set aside</span>
                      </div>
                      <p className="mt-2.5 flex items-center gap-1 text-[11px] text-ink/60">
                        <Clock className="h-3 w-3" /> Waiting for proof · returns in{" "}
                        <strong className="tabular-nums text-ink">{mmss(24 * 60 - heldFor)}</strong>
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-xl border border-dashed border-sand-300 p-3 text-ink/45">
                    <p className="text-sm">3 · Final check</p>
                    <p className="text-xs">{euro(40)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Chip({
  icon: Icon,
  title,
  sub,
  className,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  sub: string;
  className: string;
}) {
  return (
    <div className={`absolute z-10 hidden lg:block ${className}`}>
      <div className="chip-pop rounded-2xl bg-white/95 px-4 py-3 shadow-lift ring-1 ring-sand-200 backdrop-blur">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-moss-600 text-white">
            <Icon className="h-3.5 w-3.5" />
          </span>
          {title}
        </p>
        <p className="mt-0.5 pl-8 text-xs text-ink/50">{sub}</p>
      </div>
    </div>
  );
}
