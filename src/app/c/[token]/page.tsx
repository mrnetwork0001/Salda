"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Camera,
  Check,
  Clock,
  Eye,
  Hourglass,
  KeyRound,
  Link2Off,
  MessageCircleWarning,
  Receipt as ReceiptIcon,
  ShieldCheck,
  Undo2,
} from "lucide-react";
import { hashOfPreimage, isReleaseKey, releaseKeyFromFragment } from "@/components/release-keys";
import { Avatar, Button, buttonClass, Countdown, cx, Logo, ModeBadge, Pill, Toast, useServerNow } from "@/components/ui";
import { money, moneyOf, rateWord } from "@/lib/corridors";
import { clock, shortHash } from "@/lib/format";
import type { CheckerStage, CheckerView } from "@/lib/types";

type ToastState = { message: string; tone: "ok" | "error" } | null;

/** What the link's fragment holds, checked against the stage in this browser. */
type KeyState =
  | { kind: "checking" }
  | { kind: "missing" }
  | { kind: "malformed" }
  | { kind: "mismatch" }
  | { kind: "ok"; preimage: string };

const NOT_YET_REASONS = [
  "The work is not finished yet",
  "Only part of it is done",
  "The materials are not here yet",
  "I could not get there yet",
];

const isOpen = (m: CheckerStage) => m.status === "LOCKED" || m.status === "PROOF_SUBMITTED";

/** A trusted checker's no-login page: look at the work, then approve or say not yet. */
export default function CheckerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [view, setView] = useState<CheckerView | null>(null);
  const [missing, setMissing] = useState(false);
  const [requested, setRequested] = useState<string | null>(null);
  const [fragmentKey, setFragmentKey] = useState<string | null | undefined>(undefined);
  const [toast, setToast] = useState<ToastState>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/checker/${token}`, { cache: "no-store" });
      if (res.status === 404) return setMissing(true);
      if (res.ok) setView((await res.json()) as CheckerView);
    } catch {
      // Keep the last known state; the next poll retries.
    }
  }, [token]);

  useEffect(() => {
    const stage = new URLSearchParams(window.location.search).get("m");
    setRequested(stage);
    // Take the key out of the address bar as soon as it is read, so it does not
    // linger in history, synced tabs or a screenshot. It is kept for this tab
    // only (sessionStorage), so a reload still works.
    const storeKey = `salda.checkerKey.${token}.${stage ?? ""}`;
    const readKey = () => {
      const fromLink = releaseKeyFromFragment();
      if (fromLink) {
        try {
          window.sessionStorage.setItem(storeKey, fromLink);
        } catch {
          // Storage blocked: the key stays in memory for this page view.
        }
        // After the router's own first history update, which would otherwise put the fragment back.
        setTimeout(() => {
          if (window.location.hash) {
            window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
          }
        }, 0);
        setFragmentKey(fromLink);
        return;
      }
      let saved: string | null = null;
      try {
        saved = window.sessionStorage.getItem(storeKey);
      } catch {
        saved = null;
      }
      setFragmentKey((current) => saved ?? current ?? null);
    };
    readKey();
    window.addEventListener("hashchange", readKey);
    void load();
    const timer = setInterval(load, 2500);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", readKey);
    };
  }, [load, token]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  if (missing) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <Logo />
        <span className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-sand-100 text-ink/55">
          <Link2Off className="h-5 w-5" />
        </span>
        <h1 className="font-display text-2xl font-semibold">This link no longer works</h1>
        <p className="max-w-xs text-sm text-ink/60">
          The person who asked you may have chosen someone else to check the work. Ask them to send a new link.
        </p>
      </main>
    );
  }
  if (!view || fragmentKey === undefined) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-ink/60">Loading…</main>;
  }

  return (
    <div className="min-h-screen pb-16">
      <header className="border-b border-sand-200 bg-paper/80 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <ModeBadge mode={view.mode} />
        </div>
      </header>
      <main className="mx-auto max-w-xl space-y-5 px-4 pt-6">
        <CheckerScreen
          token={token}
          view={view}
          setView={setView}
          requested={requested}
          fragmentKey={fragmentKey}
          onToast={setToast}
        />
      </main>
      {toast && <Toast message={toast.message} tone={toast.tone} />}
    </div>
  );
}

function CheckerScreen({
  token,
  view,
  setView,
  requested,
  fragmentKey,
  onToast,
}: {
  token: string;
  view: CheckerView;
  setView: (v: CheckerView) => void;
  requested: string | null;
  fragmentKey: string | null;
  onToast: (t: ToastState) => void;
}) {
  const now = useServerNow(view.now);
  const { project, checker } = view;
  const firstName = checker.name.split(/\s+/)[0] || checker.name;

  // The stage named in the link, else the one waiting now, else the latest that moved.
  const stage = useMemo(() => {
    const list = project.milestones;
    return (
      list.find((m) => m.id === requested) ??
      list.find(isOpen) ??
      [...list].reverse().find((m) => m.status !== "PLANNED") ??
      list[0]
    );
  }, [project.milestones, requested]);
  const index = project.milestones.findIndex((m) => m.id === stage?.id);
  const open = !!stage && isOpen(stage) && (!stage.expiresAt || Date.parse(stage.expiresAt) > now);

  // Check the fragment's key against this stage's lock, in this browser only.
  const [keyState, setKeyState] = useState<KeyState>({ kind: "checking" });
  useEffect(() => {
    let cancelled = false;
    if (!fragmentKey) return setKeyState({ kind: "missing" });
    if (!isReleaseKey(fragmentKey)) return setKeyState({ kind: "malformed" });
    if (!stage?.paymentHash) return setKeyState({ kind: "mismatch" });
    setKeyState({ kind: "checking" });
    hashOfPreimage(fragmentKey)
      .then((hash) => {
        if (cancelled) return;
        setKeyState(
          hash === stage.paymentHash!.toLowerCase() ? { kind: "ok", preimage: fragmentKey } : { kind: "mismatch" }
        );
      })
      .catch(() => !cancelled && setKeyState({ kind: "mismatch" }));
    return () => {
      cancelled = true;
    };
  }, [fragmentKey, stage?.paymentHash]);

  // Let the sender see that the link was opened. Sends no key.
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (!stage || !open || stage.review?.openedAt || told.current === stage.paymentHash) return;
    told.current = stage.paymentHash ?? null;
    void fetch(`/api/checker/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "opened", milestoneId: stage.id }),
    }).catch(() => undefined);
  }, [token, stage, open]);

  const [busy, setBusy] = useState<"approve" | "not_yet" | null>(null);
  const [mode, setMode] = useState<"idle" | "confirm" | "not_yet">("idle");
  const [reason, setReason] = useState(NOT_YET_REASONS[0]);

  async function act(action: "approve" | "not_yet") {
    if (!stage) return;
    setBusy(action);
    try {
      const res = await fetch(`/api/checker/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          milestoneId: stage.id,
          // The key leaves this phone only here, at the moment of approval.
          ...(action === "approve" && keyState.kind === "ok" ? { preimage: keyState.preimage } : {}),
          ...(action === "not_yet" ? { note: reason } : {}),
        }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; state?: CheckerView };
      if (data.state) setView(data.state);
      if (!data.ok) onToast({ message: data.error || "Something went wrong", tone: "error" });
      else if (action === "not_yet") onToast({ message: "Thank you. They can see your message now.", tone: "ok" });
      setMode("idle");
    } catch {
      onToast({ message: "Cannot reach Salda. Check your connection and try again.", tone: "error" });
    } finally {
      setBusy(null);
    }
  }

  if (!stage) return null;
  // The job's corridor: naira and euros for Lagos, rupiah and ringgit for Surabaya.
  const mo = moneyOf(view);
  const amountNgn = stage.amountEur * view.eurNgn;

  return (
    <>
      <section className="hero-surface relative overflow-hidden rounded-[28px] text-white shadow-lift">
        <div aria-hidden className="hero-grid absolute inset-0" />
        <div className="relative p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={checker.name} size="lg" className="ring-white/20" />
              <div className="min-w-0">
                <p className="truncate font-semibold">For {checker.name}</p>
                <p className="truncate text-xs text-white/55">
                  {checker.relationship || "Checking the work for the family"}
                </p>
              </div>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-inset ring-white/15">
              <Eye className="h-5 w-5 text-moss-200" />
            </span>
          </div>

          <p className="mt-7 text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-200">
            {project.title} · Stage {index + 1} of {project.milestones.length}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            {open ? `Is “${stage.title}” done?` : stage.title}
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/70">
            {open
              ? `You were asked to check the work before ${project.vendor} is paid. If it is done, you can approve and pay them from here.`
              : `${project.vendor} is doing this work for your family.`}
          </p>

          <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs text-white/55">{open ? `Set aside for ${project.vendor}` : "Stage amount"}</p>
              <p className="mt-0.5 font-display text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">
                {mo.l(amountNgn)}
              </p>
              <p className="mt-1 text-sm text-white/60">
                {mo.s(stage.amountEur)}
                <span className="text-white/40"> · {mo.rate}, {rateWord(view.rate)}</span>
              </p>
            </div>
            {open && stage.expiresAt && (
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-inset ring-white/15">
                <Hourglass className="h-3.5 w-3.5 text-gold-400" />
                Goes back in <Countdown until={stage.expiresAt} now={now} />
              </p>
            )}
          </div>
        </div>
      </section>

      {open && <ProofCard stage={stage} vendor={project.vendor} />}

      {open ? (
        <section className="rounded-3xl border border-sand-200/80 bg-white p-5 shadow-soft sm:p-6">
          <KeyStatus keyState={keyState} />

          {stage.review?.verdict === "not_yet" && mode === "idle" && (
            <div className="mt-4 rounded-2xl bg-sand-50 p-3.5 ring-1 ring-inset ring-sand-200">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink/45">
                You said not yet{stage.review.verdictAt ? ` at ${clock(stage.review.verdictAt)}` : ""}
              </p>
              <p className="mt-1 text-sm text-ink/75">“{stage.review.note}”</p>
              <p className="mt-1.5 text-xs text-ink/50">When the work is finished, come back to this link and approve.</p>
            </div>
          )}

          {mode === "confirm" && keyState.kind === "ok" ? (
            <div className="mt-5 animate-rise rounded-2xl border border-moss-200 bg-moss-50/60 p-4">
              <p className="font-semibold text-moss-900">
                Pay {project.vendor} {mo.l(amountNgn)} now?
              </p>
              <p className="mt-1 text-sm leading-relaxed text-ink/65">
                They are paid straight away. Once paid, it cannot be taken back, so only approve if you have seen
                the work.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button variant="secondary" disabled={!!busy} onClick={() => setMode("idle")}>
                  Back
                </Button>
                <Button disabled={!!busy} onClick={() => act("approve")}>
                  {busy === "approve" ? (
                    <>
                      <Spinner /> Paying…
                    </>
                  ) : (
                    "Yes, pay now"
                  )}
                </Button>
              </div>
            </div>
          ) : mode === "not_yet" ? (
            <div className="mt-5 animate-rise rounded-2xl border border-sand-200 bg-sand-50/70 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <MessageCircleWarning className="h-4 w-4 text-clay-600" /> What is missing?
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {NOT_YET_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    aria-pressed={reason === r}
                    className={cx(
                      "rounded-full px-3 py-1.5 text-sm font-medium transition",
                      reason === r ? "bg-ink text-white" : "bg-white text-ink/70 ring-1 ring-inset ring-sand-200 hover:text-ink"
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value.slice(0, 280))}
                rows={2}
                aria-label="Your message"
                className="mt-3 w-full resize-none rounded-xl border border-sand-300 bg-white px-3.5 py-2.5 text-ink focus:border-moss-500 focus:shadow-ring focus:outline-none"
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="secondary" disabled={!!busy} onClick={() => setMode("idle")}>
                  Back
                </Button>
                <Button variant="danger" disabled={!!busy || !reason.trim()} onClick={() => act("not_yet")}>
                  {busy === "not_yet" ? "Sending…" : "Send"}
                </Button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink/50">
                Nothing is paid and nothing is cancelled. The money stays set aside, and the family sees your message.
              </p>
            </div>
          ) : (
            <>
              <Button
                size="lg"
                className="mt-5 w-full"
                disabled={!!busy || keyState.kind !== "ok"}
                onClick={() => setMode("confirm")}
              >
                <Check className="h-5 w-5" /> It&apos;s done, approve and pay
              </Button>
              <Button
                variant="secondary"
                className="mt-2 w-full"
                disabled={!!busy}
                onClick={() => setMode("not_yet")}
              >
                Not done yet
              </Button>
            </>
          )}

          {view.mode === "sim" && (
            <p className="mt-4 rounded-xl bg-gold-100/60 px-3 py-2 text-xs text-gold-700">
              Demo money. This is a simulated payment, not real funds.
            </p>
          )}
        </section>
      ) : (
        <Outcome stage={stage} vendor={project.vendor} checkerName={checker.name} firstName={firstName} />
      )}

      <AllStages stages={project.milestones} current={stage.id} eurNgn={view.eurNgn} corridor={view.corridor} />
      <HowItWorks stage={stage} keyState={keyState} mode={view.mode} />
    </>
  );
}

function ProofCard({ stage, vendor }: { stage: CheckerStage; vendor: string }) {
  if (!stage.proof) {
    return (
      <section className="flex items-start gap-3 rounded-3xl border border-dashed border-sand-300 bg-sand-50/60 p-5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-ink/45 shadow-soft">
          <Camera className="h-[18px] w-[18px]" />
        </span>
        <div>
          <p className="font-semibold">No photo from {vendor} yet</p>
          <p className="mt-0.5 text-sm leading-relaxed text-ink/60">
            Go and look at the work yourself. If they send a photo, it appears here straight away.
          </p>
        </div>
      </section>
    );
  }
  return (
    <section className="overflow-hidden rounded-3xl border border-sand-200/80 bg-white shadow-soft">
      {stage.proof.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/proof/${stage.proof.photo}`}
          alt={`Photo from ${vendor} for ${stage.title}`}
          className="max-h-80 w-full object-cover"
        />
      )}
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink/45">
            <Camera className="h-3.5 w-3.5" /> Proof from {vendor}
          </p>
          <span className="text-xs text-ink/45">{clock(stage.proof.submittedAt)}</span>
        </div>
        <p className="mt-1.5 text-[15px] leading-snug">{stage.proof.note}</p>
      </div>
    </section>
  );
}

function KeyStatus({ keyState }: { keyState: KeyState }) {
  if (keyState.kind === "ok" || keyState.kind === "checking") {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-moss-50/70 p-3.5 ring-1 ring-inset ring-moss-200/70">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-moss-700 ring-1 ring-inset ring-moss-200">
          <KeyRound className="h-4 w-4" />
        </span>
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-moss-800">
            {keyState.kind === "ok" ? "You can approve this payment" : "Checking your link…"}
          </p>
          <p className="text-xs leading-relaxed text-ink/55">
            Your link carries the release key. It stays on this phone until you approve.
          </p>
        </div>
      </div>
    );
  }
  const copy =
    keyState.kind === "missing"
      ? "Part of the link is missing, so you cannot approve from it. Messaging apps sometimes cut long links. Ask for the full link to be sent again."
      : keyState.kind === "malformed"
        ? "The end of the link looks damaged, so you cannot approve from it. Ask for the full link to be sent again."
        : "This link was made for an earlier round of this stage. Ask for a new link to approve it.";
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-gold-100/60 p-3.5 ring-1 ring-inset ring-gold-400/30">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-gold-700 ring-1 ring-inset ring-gold-400/30">
        <Link2Off className="h-4 w-4" />
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-semibold text-gold-700">You can look, but not approve, from this link</p>
        <p className="mt-0.5 text-xs leading-relaxed text-ink/65">{copy}</p>
        <p className="mt-1 text-xs leading-relaxed text-ink/50">You can still tell them if the work is not done yet.</p>
      </div>
    </div>
  );
}

function Outcome({
  stage,
  vendor,
  checkerName,
  firstName,
}: {
  stage: CheckerStage;
  vendor: string;
  checkerName: string;
  firstName: string;
}) {
  if (stage.status === "RELEASED") {
    const byYou = stage.review?.verdict === "approved" && stage.review.by === checkerName;
    return (
      <section className="animate-rise overflow-hidden rounded-3xl border border-moss-200 bg-white shadow-soft">
        <div className="flex flex-col items-center bg-gradient-to-b from-moss-50 to-white px-6 pb-6 pt-8 text-center">
          <span className="flex h-16 w-16 animate-pop items-center justify-center rounded-full bg-moss-600 text-white shadow-button">
            <Check className="h-8 w-8" />
          </span>
          <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight">
            {byYou ? `Thank you, ${firstName}` : "Already paid"}
          </h2>
          <p className="mt-1 max-w-xs text-sm text-ink/65">
            {byYou
              ? `You approved the work and ${vendor} was paid${stage.latencyMs ? ` in ${stage.latencyMs} ms` : ""}. The family can see you approved it.`
              : `${vendor} has been paid for this stage. Nothing more to do.`}
          </p>
        </div>
        {stage.receiptId && (
          <div className="border-t border-sand-100 p-5">
            <Link href={`/r/${stage.receiptId}`} className={cx(buttonClass("primary", "md"), "w-full")}>
              <ReceiptIcon className="h-4 w-4" /> View proof of payment
            </Link>
          </div>
        )}
      </section>
    );
  }

  const copy =
    stage.status === "REFUNDED"
      ? {
          icon: Undo2,
          title: "This stage was called off",
          body:
            stage.refundReason === "expired"
              ? "Nobody approved it in time, so the money went back to the family. Nothing was paid."
              : "The family cancelled this stage and the money went back to them. Nothing was paid.",
        }
      : stage.status === "PLANNED"
        ? {
            icon: Clock,
            title: "Nothing to check yet",
            body: `Money has not been set aside for this stage. You will be asked when ${vendor} is ready.`,
          }
        : {
            icon: Clock,
            title: "Time is up for this stage",
            body: "It was not approved in time, so the money is on its way back to the family.",
          };
  const Icon = copy.icon;
  return (
    <section className="animate-rise rounded-3xl border border-sand-200/80 bg-white p-6 text-center shadow-soft">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sand-100 text-ink/60">
        <Icon className="h-5 w-5" />
      </span>
      <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight">{copy.title}</h2>
      <p className="mx-auto mt-1 max-w-xs text-sm text-ink/60">{copy.body}</p>
    </section>
  );
}

function AllStages({
  stages,
  current,
  eurNgn,
  corridor,
}: {
  stages: CheckerStage[];
  current: string;
  eurNgn: number;
  corridor: CheckerView["corridor"];
}) {
  const mo = money(corridor, eurNgn);
  if (stages.length < 2) return null;
  return (
    <section className="rounded-3xl border border-sand-200/80 bg-white p-5 shadow-soft">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">The whole job</p>
      <ol className="mt-3 space-y-2">
        {stages.map((m, i) => (
          <li
            key={m.id}
            className={cx(
              "flex items-center gap-3 rounded-2xl px-3 py-2.5",
              m.id === current ? "bg-moss-50/70 ring-1 ring-inset ring-moss-200/70" : "bg-sand-50/60"
            )}
          >
            <span
              className={cx(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                m.status === "RELEASED" ? "bg-moss-600 text-white" : "bg-white text-ink/55 ring-1 ring-sand-200"
              )}
            >
              {m.status === "RELEASED" ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{m.title}</p>
              <p className="text-xs tabular-nums text-ink/50">{mo.lOfEur(m.amountEur)}</p>
            </div>
            <StagePill m={m} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function StagePill({ m }: { m: CheckerStage }) {
  switch (m.status) {
    case "LOCKED":
    case "PROOF_SUBMITTED":
      return <Pill tone="gold">Waiting</Pill>;
    case "RELEASED":
      return <Pill tone="green">Paid</Pill>;
    case "REFUNDED":
      return <Pill tone="red">Called off</Pill>;
    default:
      return <Pill>Later</Pill>;
  }
}

/** Fiber details for the curious, out of the way of the main screen. */
function HowItWorks({ stage, keyState, mode }: { stage: CheckerStage; keyState: KeyState; mode: CheckerView["mode"] }) {
  return (
    <details className="group rounded-2xl border border-sand-200 bg-white/70 px-4 py-3 text-sm">
      <summary className="cursor-pointer list-none font-medium text-ink/65 marker:hidden">
        <span className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-moss-600" /> How your approval works
          </span>
          <span className="text-xs text-ink/40 group-open:hidden">Show</span>
          <span className="hidden text-xs text-ink/40 group-open:inline">Hide</span>
        </span>
      </summary>
      <div className="mt-3 space-y-3 text-ink/70">
        <p>
          The money is held in a Fiber Network hold invoice on the builder&apos;s side. It can only be paid with the
          release key that was made on the sender&apos;s phone. Salda keeps only its SHA-256 fingerprint, so Salda cannot
          pay on its own.
        </p>
        <p>
          The key is in your link after the <code className="rounded bg-sand-100 px-1 font-mono text-xs">#</code>. Browsers
          never send that part to a server, so opening this page did not reveal it. Your phone checks it against the
          fingerprint below and sends it only when you approve. Saying &ldquo;not done yet&rdquo; never sends it.
        </p>
        <dl className="space-y-2 font-mono text-xs">
          <Item label="Payment hash (fingerprint)" value={stage.paymentHash ? shortHash(stage.paymentHash, 18, 12) : "–"} />
          <Item
            label="Key in your link"
            value={
              keyState.kind === "ok"
                ? "Present, matches the fingerprint"
                : keyState.kind === "missing"
                  ? "Missing"
                  : keyState.kind === "checking"
                    ? "Checking"
                    : "Does not match"
            }
          />
          <Item label="Network" value={mode === "live" ? "Live Fiber nodes" : "Simulated Fiber nodes"} />
        </dl>
      </div>
    </details>
  );
}

function Item({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-ink/45">{label}</dt>
      <dd className="break-all text-ink/80">{value}</dd>
    </div>
  );
}

function Spinner() {
  return <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />;
}
