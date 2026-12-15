"use client";

// The guided tour for people who review Salda on their own ("Take the 90-second tour", or /app?tour=1).
// It walks the one story in order and visits the real screens: it switches tabs, scrolls each stop into
// view and spotlights it, but it never presses a payment button. The judge does that.
//
// Stops are found through data-tour="…" attributes on the panels. If one is missing (an empty state, a
// section with no job yet), the step still shows, without a spotlight.

import { Compass, ExternalLink, Hand, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";
import { getCorridor } from "@/lib/corridors";
import { TYPICAL_TRANSFER_PCT } from "@/lib/fees";
import type { SenderView } from "@/lib/types";
import type { TabId } from "./story";
import { Avatar, buttonClass, cx } from "./ui";

interface Step {
  id: string;
  tab: TabId;
  /** CSS selectors, tried in order when the step opens; the first one on the page is spotlit. */
  targets: () => string[];
  eyebrow: string;
  title: string;
  body: ReactNode;
  /** A small "try it yourself" line. */
  hint?: ReactNode;
  /** A link that opens another page (in a new tab, so the tour keeps its place). */
  action?: { label: string; href: string };
  /** Opens the Fiber Inspector for this step. */
  inspector?: boolean;
}

const OPEN = new Set(["LOCKED", "PROOF_SUBMITTED"]);

/**
 * The job the protected-payment stops talk about, so set aside, checker and builder's page are the same job:
 * one with a stage set aside from this device, else one whose next stage is ready to set aside, else one with
 * money set aside elsewhere, else the first.
 */
function focusJob(state: SenderView): SenderView["projects"][number] | undefined {
  const onPage = (sel: string) => document.querySelector(sel)?.getAttribute("data-tour-job");
  const id =
    onPage('[data-tour="stage-open"][data-tour-key="here"]') ??
    onPage('[data-tour="stage-next"]') ??
    state.projects.find((p) => p.managedHere && p.milestones.some((m) => OPEN.has(m.status)))?.id;
  return state.projects.find((p) => p.id === id) ?? state.projects.find((p) => p.managedHere) ?? state.projects[0];
}

function buildSteps(state: SenderView): Step[] {
  const c = getCorridor(state.corridor);
  const mum = c.people.mum;
  const builder = c.people.builder.name;
  const checker = c.people.checker.name;
  const checkerFirst = checker.split(/\s+/)[0];
  const from = c.sender.city;
  const home = c.recipient.city;
  const sim = state.mode !== "live";

  // On the protected tab the page decides which job is in focus; elsewhere the data does.
  const focus = typeof document === "undefined" ? state.projects[0] : focusJob(state);
  const focusOpen = !!focus?.milestones.some((m) => OPEN.has(m.status));
  const keyHere = typeof document !== "undefined" && !!document.querySelector('[data-tour="stage-open"][data-tour-key="here"]');
  const job = (sel: string) => {
    const id = focusJob(state)?.id;
    return id ? [`${sel}[data-tour-job="${id}"]`, sel] : [sel];
  };

  return [
    {
      id: "home-goals",
      tab: "home",
      targets: () => ['[data-tour="home-goals"]'],
      eyebrow: "Home",
      title: "One family, three goals",
      body: (
        <>
          You live in {from} and look after family in {home}. Every payment belongs to one of three goals: everyday
          support for {mum}, the house project, and the family circle.
        </>
      ),
    },
    {
      id: "home-next",
      tab: "home",
      targets: () => ['[data-tour="home-next"]'],
      eyebrow: "Home",
      title: "What needs you, in one list",
      body: (
        <>
          Requests from home, work waiting for your approval and circle rounds closing soon, most urgent first. Tap a
          row to go straight to it.
        </>
      ),
    },
    {
      id: "send",
      tab: "send",
      targets: () => ['[data-tour="send-form"]'],
      eyebrow: "Everyday support",
      title: "Built to arrive in about a second",
      body: (
        <>
          Choose what it is for and how much. A Fiber payment is designed to reach {mum} in {home} in about a second,
          and every payment comes with its own receipt that shows the time it really took.
        </>
      ),
      hint: <>Try it: press Send. The tour never pays for you.</>,
    },
    {
      id: "fees",
      tab: "send",
      targets: () => ['[data-tour="fees"]'],
      eyebrow: "Everyday support",
      title: "A cost check on every amount",
      body: (
        <>
          A typical money transfer costs about {TYPICAL_TRANSFER_PCT}% of what you send (World Bank average). Salda
          puts its own fee next to it, measured on your last payment.
        </>
      ),
    },
    {
      id: "set-aside",
      tab: "protected",
      targets: () => [
        ...job('[data-tour="stage-open"][data-tour-key="here"]'),
        ...job('[data-tour="stage-next"]'),
        ...job('[data-tour="stage-open"]'),
        '[data-tour="protected-hero"]',
      ],
      eyebrow: "House project",
      title: "Set aside, released only by you",
      body: (
        <>
          Money for {builder} is set aside, not handed over. Its release key is made on this phone and Salda only keeps
          a fingerprint of it, so Salda cannot pay {builder} without you. No approval by the deadline? It comes back on
          its own.
        </>
      ),
      hint: keyHere ? (
        <>Try it: press Release key to see the key this device made. Only its fingerprint ever reached Salda.</>
      ) : (
        <>Try it: press Set aside on the next stage, then Release key to see it.</>
      ),
    },
    {
      id: "checker",
      tab: "protected",
      targets: () => [...job('[data-tour="checker"]'), '[data-tour="protected-hero"]'],
      eyebrow: "House project",
      title: `${checkerFirst} checks the work for you`,
      body: (
        <>
          You cannot see the roof from {from}. Name someone at home, like {checker}: they open a private link, look at
          the work and approve for you. The key rides in the link, after the #, so Salda sees it only when{" "}
          {checkerFirst} approves.
        </>
      ),
    },
    {
      id: "vendor",
      tab: "protected",
      targets: () => [...job('[data-tour="vendor-link"]'), '[data-tour="protected-hero"]'],
      eyebrow: "The builder's side",
      title: "Nobody can take it early",
      body: (
        <>
          {builder} gets a page with no login that shows the money waiting. There, press “Try to take it now”: the
          receiving node (run by Salda in this demo, standing in for {builder}&apos;s own) tries to claim the money
          without your key, checks it against the lock and refuses. Nothing moves.
        </>
      ),
      hint: focusOpen ? undefined : <>Set a stage aside first, so there is money for them to try for.</>,
      action: focus?.vendorToken ? { label: `Open ${builder}'s page`, href: `/v/${focus.vendorToken}` } : undefined,
    },
    {
      id: "mum-asks",
      tab: "send",
      targets: () => ['[data-tour="open-requests"]', '[data-tour="mum-asks"]'],
      eyebrow: "Everyday support",
      title: `${mum} asks, you pay`,
      body: (
        <>
          {mum} opens a simple page, says what it is for and how much in {c.recipient.currency.name}, and sends you the
          link on WhatsApp. You pay it in one tap.
        </>
      ),
      action: { label: `Open ${mum}'s page`, href: `/ask?corridor=${c.id}${state.wallet ? `&to=${state.wallet.publicId}` : ""}` },
    },
    {
      id: "circle",
      tab: "circle",
      targets: () => ['[data-tour="circle"]'],
      eyebrow: "Family circle",
      title: `${c.circle.name}: all or nothing`,
      body: (
        <>
          Relatives each set aside their share, and one of them takes the whole pot this round. It is paid out only
          when everyone is in. If anyone misses the deadline, everyone gets their money back.
        </>
      ),
    },
    {
      id: "receipts",
      tab: "activity",
      targets: () => ['[data-tour="receipts"]'],
      eyebrow: "Activity",
      title: "Receipts anyone can check",
      body: (
        <>
          Every payment has a receipt page. Share it, and anyone can check in their own browser that the payment really
          completed, with no account and no need to trust Salda.
        </>
      ),
    },
    {
      id: "inspector",
      tab: "activity",
      inspector: true,
      targets: () => ['[data-tour="inspector"]'],
      eyebrow: "Under the hood",
      title: "The Fiber Inspector",
      body: sim ? (
        <>
          Every call Salda made to a Fiber node, as raw JSON-RPC, with balances before and after. The badge says
          SIMULATED: a built-in simulator answers the same calls a real node would. On real nodes it says LIVE FIBER.
        </>
      ) : (
        <>
          Every call Salda made to a Fiber node, as raw JSON-RPC, with balances before and after. The badge says LIVE
          FIBER: these calls went to real Fiber nodes.
        </>
      ),
    },
  ];
}

type Rect = { top: number; left: number; width: number; height: number };

const PAD = 8;
const CARD_W = 372;
const GAP = 16;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

function useIsPhone(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 767px)");
    setPhone(q.matches);
    const on = () => setPhone(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return phone;
}

function find(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el && el.getClientRects().length > 0) return el;
  }
  return null;
}

function sameRect(a: Rect | null, b: Rect | null) {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

export function Tour({
  state,
  onClose,
  onTab,
  onInspector,
}: {
  state: SenderView;
  onClose: () => void;
  onTab: (tab: TabId) => void;
  onInspector: (open: boolean) => void;
}) {
  const steps = buildSteps(state);
  const [index, setIndex] = useState(-1); // -1: the welcome card
  const step = index >= 0 ? steps[index] : null;
  const [rect, setRect] = useState<Rect | null>(null);
  const [searching, setSearching] = useState(false);
  const [cardH, setCardH] = useState(260);
  const [viewport, setViewport] = useState({ w: 1440, h: 900 });
  const cardRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const openedInspector = useRef(false);
  const reduced = usePrefersReducedMotion();
  const phone = useIsPhone();
  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  const close = useCallback(() => onClose(), [onClose]);
  const next = useCallback(() => setIndex((i) => (i >= stepsRef.current.length - 1 ? i : i + 1)), []);
  const back = useCallback(() => setIndex((i) => Math.max(-1, i - 1)), []);

  // Keyboard: Esc closes, arrow keys move.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (!typing && e.key === "ArrowRight") {
        if (index >= stepsRef.current.length - 1) close();
        else next();
      } else if (!typing && e.key === "ArrowLeft") back();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, close, next, back]);

  // Entering a step: switch tab, open or close the Inspector, then find the stop and bring it into view.
  const stepId = step?.id;
  useEffect(() => {
    const current = index >= 0 ? stepsRef.current[index] : null;
    targetRef.current = null;
    setRect(null);
    if (!current) return;

    const wantInspector = !!current.inspector;
    if (wantInspector) {
      openedInspector.current = true;
      onInspector(true);
    } else if (openedInspector.current) {
      openedInspector.current = false;
      onInspector(false);
    }
    onTab(current.tab);

    setSearching(true);
    let cancelled = false;
    let frame = 0;
    const started = performance.now();
    const look = () => {
      if (cancelled) return;
      const el = find(current.targets());
      if (el) {
        targetRef.current = el;
        setSearching(false);
        // Let the tab switch's own scroll-to-top start first, then take over.
        window.setTimeout(() => !cancelled && bringIntoView(el), 60);
        return;
      }
      if (performance.now() - started > 1500) {
        setSearching(false);
        return;
      }
      frame = requestAnimationFrame(look);
    };
    frame = requestAnimationFrame(look);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, stepId]);

  function bringIntoView(el: HTMLElement) {
    // The Inspector is a fixed drawer: nothing to scroll.
    if (getComputedStyle(el).position === "fixed" || el.closest('[data-tour="inspector"]')) return;
    const r = el.getBoundingClientRect();
    const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const topSpace = Math.max(header, 0) + 16;
    const isPhone = window.matchMedia("(max-width: 767px)").matches;
    const bottomSpace = isPhone ? (cardRef.current?.offsetHeight ?? 280) + 16 : 24;
    const room = window.innerHeight - topSpace - bottomSpace;
    const offset = r.height + PAD * 2 <= room ? topSpace + (room - r.height) / 2 : topSpace + PAD;
    const top = Math.max(0, window.scrollY + r.top - offset);
    if (Math.abs(top - window.scrollY) < 4) return;
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  }

  // Follow the stop while the page scrolls, polls or reflows.
  useEffect(() => {
    let frame = 0;
    let last: Rect | null = null;
    const tick = () => {
      let el = targetRef.current;
      const current = index >= 0 ? stepsRef.current[index] : null;
      if (el && !el.isConnected && current) {
        // The panel re-rendered (a poll, a tab remount): pick the stop up again.
        el = find(current.targets());
        targetRef.current = el;
      }
      let r: Rect | null = null;
      if (el) {
        const b = el.getBoundingClientRect();
        if (b.width > 0 && b.height > 0) {
          // Kept inside the screen sideways, so the ring stays visible on full-width or overflowing stops.
          const left = Math.max(b.left - PAD, 3);
          const right = Math.min(b.right + PAD, window.innerWidth - 3);
          r = { top: b.top - PAD, left, width: Math.max(right - left, 0), height: b.height + PAD * 2 };
        }
      }
      if (!sameRect(r, last)) {
        last = r;
        setRect(r);
      }
      const h = cardRef.current?.offsetHeight;
      if (h) setCardH((old) => (Math.abs(old - h) > 1 ? h : old));
      setViewport((v) => (v.w === window.innerWidth && v.h === window.innerHeight ? v : { w: window.innerWidth, h: window.innerHeight }));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index]);

  // Focus the card on each step so keyboard and screen-reader users follow along.
  useLayoutEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, [index]);

  // Leaving the tour mid-way through the Inspector step leaves the Inspector open to explore; nothing else to undo.

  if (!step) return <Welcome state={state} onStart={() => setIndex(0)} onClose={close} cardRef={cardRef} />;

  const last = index === steps.length - 1;
  const hole = rect;
  const transition = reduced ? undefined : "top 320ms cubic-bezier(.2,.8,.2,1), left 320ms cubic-bezier(.2,.8,.2,1), width 320ms cubic-bezier(.2,.8,.2,1), height 320ms cubic-bezier(.2,.8,.2,1)";

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-[70]" aria-live="polite">
      {/* Dimming with a rounded cut-out over the stop. Outside the cut-out, clicks are held back. */}
      {hole ? (
        <>
          <div
            aria-hidden
            className="pointer-events-none fixed rounded-[26px]"
            style={{
              top: hole.top,
              left: hole.left,
              width: hole.width,
              height: hole.height,
              boxShadow: "0 0 0 2px rgba(181,223,201,0.95), 0 0 0 8px rgba(134,201,168,0.18), 0 0 0 200vmax rgba(7,46,36,0.68)",
              transition,
            }}
          />
          <Blockers hole={hole} viewport={viewport} />
        </>
      ) : (
        <div aria-hidden className="pointer-events-auto fixed inset-0 bg-moss-900/[0.68]" />
      )}

      <StepCard
        cardRef={cardRef}
        phone={phone}
        hole={hole}
        cardH={cardH}
        viewport={viewport}
        reduced={reduced}
        searching={searching}
        index={index}
        total={steps.length}
        step={step}
        last={last}
        onBack={back}
        onNext={last ? close : next}
        onJump={setIndex}
        onClose={close}
      />
    </div>
  );
}

/** Four panes around the cut-out that swallow clicks, so the judge can only press what the step points at. */
function Blockers({ hole, viewport }: { hole: Rect; viewport: { w: number; h: number } }) {
  const top = Math.max(0, hole.top);
  const bottom = Math.min(viewport.h, hole.top + hole.height);
  const left = Math.max(0, hole.left);
  const right = Math.min(viewport.w, hole.left + hole.width);
  const panes: CSSProperties[] = [
    { top: 0, left: 0, width: viewport.w, height: top },
    { top: bottom, left: 0, width: viewport.w, height: Math.max(0, viewport.h - bottom) },
    { top, left: 0, width: left, height: Math.max(0, bottom - top) },
    { top, left: right, width: Math.max(0, viewport.w - right), height: Math.max(0, bottom - top) },
  ];
  return (
    <>
      {panes.map((style, i) => (
        <div key={i} aria-hidden className="pointer-events-auto fixed" style={style} />
      ))}
    </>
  );
}

function StepCard({
  cardRef,
  phone,
  hole,
  cardH,
  viewport,
  reduced,
  searching,
  index,
  total,
  step,
  last,
  onBack,
  onNext,
  onJump,
  onClose,
}: {
  cardRef: RefObject<HTMLDivElement | null>;
  phone: boolean;
  hole: Rect | null;
  cardH: number;
  viewport: { w: number; h: number };
  reduced: boolean;
  searching: boolean;
  index: number;
  total: number;
  step: Step;
  last: boolean;
  onBack: () => void;
  onNext: () => void;
  onJump: (i: number) => void;
  onClose: () => void;
}) {
  const style = phone ? undefined : placeCard(hole, cardH, viewport);
  const titleId = `tour-title-${step.id}`;

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      style={style}
      className={cx(
        "pointer-events-auto fixed z-[71] overflow-hidden bg-white text-ink shadow-[0_30px_80px_-24px_rgba(7,46,36,0.6)] outline-none ring-1 ring-black/5",
        phone
          ? "inset-x-0 bottom-0 max-h-[56vh] overflow-y-auto rounded-t-[28px] pb-[env(safe-area-inset-bottom)]"
          : "rounded-3xl",
        !reduced && !phone && "transition-[top,left] duration-300 ease-out"
      )}
    >
      {/* Progress along the whole tour. */}
      <div className="h-1 bg-sand-100">
        <div
          className="h-full rounded-r-full bg-gradient-to-r from-moss-500 to-moss-300 transition-[width] duration-500 ease-out"
          style={{ width: `${((index + 1) / total) * 100}%` }}
        />
      </div>

      {phone && <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-sand-200" />}

      <div key={step.id} className="animate-rise p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <p className="pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-600">
            <span className="tabular-nums">
              {index + 1} of {total}
            </span>
            <span className="text-ink/30"> · </span>
            {step.eyebrow}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the tour"
            className="-mr-2 -mt-1 rounded-lg p-1.5 text-ink/40 transition hover:bg-sand-100 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 id={titleId} className="mt-1.5 font-display text-[22px] font-semibold leading-tight tracking-tight">
          {step.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink/65">{step.body}</p>

        {step.hint && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-gold-100/70 px-3 py-2 text-xs leading-relaxed text-gold-700 ring-1 ring-inset ring-gold-400/25">
            <Hand className="mt-px h-3.5 w-3.5 shrink-0" />
            <span>{step.hint}</span>
          </p>
        )}

        {step.action && (
          <a
            href={step.action.href}
            target="_blank"
            rel="noreferrer"
            className={cx(buttonClass("secondary", "sm"), "mt-3 w-full sm:w-auto")}
          >
            <ExternalLink className="h-4 w-4" /> {step.action.label}
          </a>
        )}

        {!hole && !searching && (
          <p className="mt-3 text-xs text-ink/45">This part of the screen is not showing right now.</p>
        )}

        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center" aria-label="Tour steps">
            {Array.from({ length: total }, (_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onJump(i)}
                aria-label={`Go to step ${i + 1}`}
                aria-current={i === index ? "step" : undefined}
                className="group flex h-6 items-center justify-center px-[2.5px]"
              >
                <span
                  className={cx(
                    "block h-1.5 rounded-full transition-all duration-300",
                    i === index ? "w-4 bg-moss-600" : i < index ? "w-1.5 bg-moss-300" : "w-1.5 bg-sand-300 group-hover:bg-sand-300/80"
                  )}
                />
              </button>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={onBack} className={buttonClass("ghost", "sm")}>
              Back
            </button>
            <button type="button" onClick={onNext} className={cx(buttonClass("primary", "sm"), "min-w-[84px]")}>
              {last ? "Finish" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Desktop placement: beside the stop if there is room, then below, then above, else the bottom-right corner. */
function placeCard(hole: Rect | null, cardH: number, viewport: { w: number; h: number }): CSSProperties {
  const width = Math.min(CARD_W, viewport.w - 32);
  const clampTop = (t: number) => Math.min(Math.max(t, 16), viewport.h - cardH - 16);
  const clampLeft = (l: number) => Math.min(Math.max(l, 16), viewport.w - width - 16);
  if (!hole) return { width, top: clampTop((viewport.h - cardH) / 2), left: clampLeft((viewport.w - width) / 2) };

  const visibleTop = Math.max(hole.top, 0);
  if (hole.left + hole.width + GAP + width <= viewport.w - 16)
    return { width, top: clampTop(visibleTop), left: hole.left + hole.width + GAP };
  if (hole.left - GAP - width >= 16) return { width, top: clampTop(visibleTop), left: hole.left - GAP - width };
  if (hole.top + hole.height + GAP + cardH <= viewport.h - 16)
    return { width, top: hole.top + hole.height + GAP, left: clampLeft(hole.left) };
  if (hole.top - GAP - cardH >= 16) return { width, top: hole.top - GAP - cardH, left: clampLeft(hole.left) };
  return { width, top: viewport.h - cardH - 24, left: viewport.w - width - 24 };
}

/** The first card: who this is about, what the tour covers, and that it never pays for you. */
function Welcome({
  state,
  onStart,
  onClose,
  cardRef,
}: {
  state: SenderView;
  onStart: () => void;
  onClose: () => void;
  cardRef: RefObject<HTMLDivElement | null>;
}) {
  const c = getCorridor(state.corridor);
  const startRef = useRef<HTMLButtonElement>(null);
  useEffect(() => startRef.current?.focus({ preventScroll: true }), []);
  const sim = state.mode !== "live";
  const cast = [
    { name: c.people.mum, role: "Everyday support" },
    { name: c.people.builder.name, role: "House project" },
    { name: c.people.checker.name, role: "Checks the work" },
    { name: c.circle.name, role: "Family circle" },
  ];
  const stops = ["Send home", "Set aside, release key", "Trusted checker", "Can't take it early", `${c.people.mum} asks`, c.circle.name, "Receipts", "Inspector"];

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-end justify-center bg-moss-900/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onClick={onClose}>
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-welcome-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="hero-surface relative w-full max-w-lg animate-rise overflow-hidden rounded-t-[28px] text-white shadow-lift outline-none sm:rounded-[28px]"
      >
        <div aria-hidden className="hero-grid absolute inset-0" />
        <div className="relative max-h-[88vh] overflow-y-auto p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8">
          <div className="flex items-start justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-moss-100 ring-1 ring-inset ring-white/15">
              <Compass className="h-3.5 w-3.5" /> The 90-second tour
            </span>
            <button type="button" onClick={onClose} aria-label="Close the tour" className="-mr-2 -mt-1 rounded-lg p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2 id="tour-welcome-title" className="mt-5 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-[34px]">
            Looking after family in {c.recipient.city}, from {c.sender.city}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-white/70">
            One person abroad, one family at home. Salda pays them over Fiber Network: everyday money built to arrive in
            about a second, building work paid only when it is done, and a savings circle that is all or nothing.
          </p>

          <ul className="mt-6 grid grid-cols-2 gap-2">
            {cast.map((p) => (
              <li key={p.name} className="flex items-center gap-2.5 rounded-2xl bg-white/[0.06] p-2.5 ring-1 ring-inset ring-white/10">
                <Avatar name={p.name} size="sm" className="ring-0" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block truncate text-[11px] text-white/50">{p.role}</span>
                </span>
              </li>
            ))}
          </ul>

          <ol className="mt-5 flex flex-wrap gap-1.5">
            {stops.map((s, i) => (
              <li key={s} className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-medium text-white/65">
                <span className="mr-1 tabular-nums text-moss-200">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>

          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-white/55">
            <Hand className="mt-px h-3.5 w-3.5 shrink-0 text-gold-400" />
            <span>
              The tour points, you press. It never sends money on its own.
              {sim && " This demo runs on a built-in simulator of Fiber nodes, with demo money."}
            </span>
          </p>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={onClose} className="h-11 rounded-xl px-4 text-sm font-semibold text-white/60 transition hover:bg-white/10 hover:text-white">
              Not now
            </button>
            <button type="button" onClick={onStart} className={cx(buttonClass("light", "lg"), "sm:min-w-[200px]")} ref={startRef}>
              Start the tour
            </button>
          </div>
          <p className="mt-4 hidden text-center text-[11px] text-white/35 sm:block">Use the arrow keys to move, Esc to leave.</p>
        </div>
      </div>
    </div>
  );
}
