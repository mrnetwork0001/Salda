"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BadgeCheck,
  Camera,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  House,
  KeyRound,
  Lock,
  MessageCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Undo2,
  UserRoundCheck,
  UserRoundPlus,
} from "lucide-react";
import { clock, duration, whatsappUrl } from "@/lib/format";
import type { Milestone, SenderProject as Project, SenderView } from "@/lib/types";
import {
  checkerLink,
  createReleaseKey,
  forgetReleaseKey,
  hashOfPreimage,
  readReleaseKeys,
  releaseKeyFor,
  saveReleaseKey,
  useReleaseKeys,
  type ReleaseKeyMap,
} from "./release-keys";
import { StoryLinks } from "./story-links";
import type { TabId } from "./story";
import {
  Avatar,
  Button,
  buttonClass,
  Card,
  Countdown,
  cx,
  EmptyState,
  Field,
  Input,
  Pill,
  SectionHeading,
  Stat,
  useServerNow,
} from "./ui";
import { useMoney } from "./use-money";
import { useOwnWallet } from "./use-own-wallet";
import type { Salda } from "./use-salda";

const WINDOWS = [
  { sec: 120, label: "2 min", note: "demo" },
  { sec: 3600, label: "1 hour" },
  { sec: 86_400, label: "24 hours" },
  { sec: 259_200, label: "3 days" },
];

const STEPS = [
  { icon: Lock, title: "You set it aside", body: "The builder can see the money is there. Nobody can spend it." },
  { icon: Camera, title: "They send proof", body: "A photo from their phone when the stage is done. No account needed." },
  { icon: BadgeCheck, title: "You approve, they're paid", body: "Your device hands over the release key, and the builder is paid at once." },
];

export function ProtectedPanel({
  salda,
  state,
  onNavigate,
}: {
  salda: Salda;
  state: SenderView;
  onNavigate: (tab: TabId) => void;
}) {
  const [creating, setCreating] = useState(state.projects.length === 0);
  const { s: send } = useMoney();
  const now = useServerNow(state.now);
  const releaseKeys = useReleaseKeys();

  // Tidy up keys whose job is done: the stage was paid, or the lock they were
  // made for has been refunded. A key for a lock still in progress is kept.
  useEffect(() => {
    const stored = readReleaseKeys();
    for (const m of state.projects.flatMap((p) => p.milestones)) {
      const key = stored[m.id];
      if (!key) continue;
      const spent = m.status === "RELEASED" || (m.status === "REFUNDED" && key.paymentHash === m.paymentHash);
      if (spent) forgetReleaseKey(m.id);
    }
  }, [state.projects]);
  const all = state.projects.flatMap((p) => p.milestones);
  const sum = (status: Milestone["status"][]) =>
    all.filter((m) => status.includes(m.status)).reduce((s, m) => s + m.amountEur, 0);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <section data-tour="protected-hero" className="hero-surface relative overflow-hidden rounded-[28px] p-6 text-white shadow-lift sm:p-8">
          <div aria-hidden className="hero-grid absolute inset-0" />
          <div className="relative">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-200">House project</p>
            <h2 className="mt-1 max-w-xl font-display text-3xl font-semibold tracking-tight">Pay only when the work is done</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
              Set money aside for a builder, landlord or supplier at home. If you do not approve in time, it comes back
              to you automatically.
            </p>
            <ol className="mt-6 grid gap-3 md:grid-cols-3">
              {STEPS.map((s, i) => {
                const SIcon = s.icon;
                return (
                  <li key={s.title} className="relative rounded-2xl bg-white/[0.06] p-4 ring-1 ring-inset ring-white/10">
                    <span className="absolute right-4 top-4 font-display text-3xl font-semibold text-white/10">{i + 1}</span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-moss-200">
                      <SIcon className="h-[18px] w-[18px]" />
                    </span>
                    <p className="mt-3 font-semibold">{s.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-white/60">{s.body}</p>
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 flex flex-col gap-2 text-xs text-white/55 sm:flex-row sm:flex-wrap sm:gap-x-6">
              <p className="flex items-center gap-2">
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-moss-200" />
                <span>
                  <strong className="font-semibold text-white/85">Only you can release it.</strong> The key stays on
                  your device, so Salda cannot pay the builder without you.
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Undo2 className="h-3.5 w-3.5 shrink-0 text-gold-400" /> No approval before the deadline? It returns
                to you on its own.
              </p>
            </div>
          </div>
        </section>

        {creating ? (
          <NewJobForm salda={salda} onDone={() => setCreating(false)} canCancel={state.projects.length > 0} />
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-sand-300 bg-white/50 py-5 text-sm font-semibold text-ink/60 transition hover:border-moss-300 hover:bg-white hover:text-moss-700"
          >
            <Plus className="h-4 w-4" /> New protected job
          </button>
        )}

        {state.projects.map((project) => (
          <JobCard
            key={project.id}
            project={project}
            salda={salda}
            now={now}
            keys={releaseKeys.keys}
            keysReady={releaseKeys.ready}
            available={state.balance?.availableEur}
          />
        ))}

        {!creating && state.projects.length === 0 && (
          <EmptyState icon={House} title="No jobs yet">
            Create one for the next thing you are paying for at home.
          </EmptyState>
        )}
      </div>

      <aside className="min-w-0 space-y-6 xl:sticky xl:top-28 xl:self-start">
        <Card className="!p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Your protection</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <Stat icon={Lock} label="Set aside now" value={send(sum(["LOCKED", "PROOF_SUBMITTED"]), 0)} />
            <Stat icon={BadgeCheck} label="Paid for work" value={send(sum(["RELEASED"]), 0)} />
            <Stat icon={RotateCcw} label="Came back" value={send(sum(["REFUNDED"]), 0)} />
            <Stat icon={House} label="Jobs" value={String(state.projects.length)} />
          </div>
          <div className="mt-4 rounded-2xl bg-moss-50/70 p-3.5 ring-1 ring-inset ring-moss-200/70">
            <p className="flex items-center gap-2 text-sm font-semibold text-moss-800">
              <KeyRound className="h-4 w-4" /> Only you can release it
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink/60">
              Each stage gets its own release key, made on this device. Salda only ever keeps a fingerprint of it, so it
              cannot pay the builder on its own. The key leaves your device only when you approve.
            </p>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink/45">
            Money set aside is held on its way to the builder and stays yours until you approve. Cancelling, or letting
            the deadline pass, brings it back without the key.
          </p>
        </Card>
        <StoryLinks current="project" state={state} onNavigate={onNavigate} />
      </aside>
    </div>
  );
}

function NewJobForm({ salda, onDone, canCancel }: { salda: Salda; onDone: () => void; canCancel: boolean }) {
  const money = useMoney();
  const { s: send, corridor } = money;
  const limits = corridor.send;
  const [title, setTitle] = useState(corridor.project.title);
  const [vendor, setVendor] = useState(corridor.people.builder.business);
  const [windowSec, setWindowSec] = useState(86_400);
  // Stage amounts are typed in the sender's currency (euros or ringgit) and sent as internal euros.
  const [stages, setStages] = useState(() =>
    corridor.project.stages.map((s) => ({ title: s.title, amount: String(s.amount) }))
  );
  const [withChecker, setWithChecker] = useState(true);
  const [checkerName, setCheckerName] = useState(corridor.people.checker.name);
  const [relationship, setRelationship] = useState(corridor.people.checker.relationship);

  const total = stages.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const valid =
    stages.every((s) => s.title.trim() && Number(s.amount) >= limits.stageMin && Number(s.amount) <= limits.stageMax) &&
    (!withChecker || !!checkerName.trim());
  const update = (i: number, patch: Partial<(typeof stages)[number]>) =>
    setStages((list) => list.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  async function create() {
    const res = await salda.act(
      {
        type: "create_project",
        title,
        vendor,
        windowSec,
        stages: stages.map((s) => ({ title: s.title, amountEur: money.fromSend(Number(s.amount)) })),
        checker: withChecker ? { name: checkerName, relationship } : null,
      },
      "Creating"
    );
    if (res.ok) onDone();
  }

  return (
    <Card>
      <SectionHeading as="h3" icon={Plus} title="New protected job" description="Nothing is set aside yet. You lock each stage when you are ready." />
      <div className="mt-6 space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="What is the job?">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Who is doing it?">
            <Input value={vendor} onChange={(e) => setVendor(e.target.value)} />
          </Field>
        </div>

        <div>
          <span className="text-sm font-medium text-ink/75">Stages</span>
          <p className="mt-0.5 text-xs text-ink/50">Split the job so only one stage of money is set aside at a time.</p>
          <div className="mt-3 space-y-2">
            {stages.map((s, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 rounded-2xl border border-sand-200 bg-sand-50/50 p-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-ink/60 ring-1 ring-sand-200">
                  {i + 1}
                </span>
                <Input
                  aria-label={`Stage ${i + 1} name`}
                  value={s.title}
                  onChange={(e) => update(i, { title: e.target.value })}
                  className="min-w-[11rem] flex-1 !py-2.5"
                />
                <div className="relative ml-auto w-28 shrink-0">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/45">
                    {money.send.symbol}
                  </span>
                  <Input
                    aria-label={`Stage ${i + 1} amount in ${money.send.name}`}
                    type="number"
                    inputMode="decimal"
                    min={limits.stageMin}
                    max={limits.stageMax}
                    value={s.amount}
                    onChange={(e) => update(i, { amount: e.target.value })}
                    className={cx("!py-2.5 font-semibold tabular-nums", money.send.symbol.length > 1 ? "pl-10" : "pl-7")}
                  />
                </div>
                <button
                  type="button"
                  aria-label={`Remove stage ${i + 1}`}
                  disabled={stages.length === 1}
                  onClick={() => setStages((list) => list.filter((_, j) => j !== i))}
                  className="rounded-lg p-2 text-ink/35 transition hover:bg-white hover:text-clay-600 disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          {stages.length < 6 && (
            <button
              type="button"
              onClick={() => setStages((list) => [...list, { title: "", amount: "" }])}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-moss-700 hover:bg-moss-50"
            >
              <Plus className="h-4 w-4" /> Add a stage
            </button>
          )}
        </div>

        <div>
          <span className="text-sm font-medium text-ink/75">How long can each stage wait for your approval?</span>
          <div className="mt-2 grid grid-cols-2 gap-1 rounded-2xl bg-sand-100 p-1 sm:grid-cols-4" role="radiogroup">
            {WINDOWS.map((w) => (
              <button
                key={w.sec}
                type="button"
                role="radio"
                aria-checked={windowSec === w.sec}
                onClick={() => setWindowSec(w.sec)}
                className={cx(
                  "rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                  windowSec === w.sec ? "bg-white text-ink shadow-soft" : "text-ink/55 hover:text-ink"
                )}
              >
                {w.label}
                {w.note && <span className="ml-1 text-xs font-normal text-ink/40">({w.note})</span>}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink/50">When this time runs out, that stage&apos;s money returns to you.</p>
        </div>

        <CheckerChoice
          on={withChecker}
          onToggle={setWithChecker}
          name={checkerName}
          setName={setCheckerName}
          relationship={relationship}
          setRelationship={setRelationship}
        />

        <div className="flex flex-col gap-3 rounded-2xl bg-ink p-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-white/55">Job total</p>
            <p className="font-display text-2xl font-semibold tabular-nums">{send(money.fromSend(total))}</p>
          </div>
          <div className="flex gap-2">
            {canCancel && (
              <Button variant="ghost" onClick={onDone} className="!text-white/70 hover:!bg-white/10 hover:!text-white">
                Cancel
              </Button>
            )}
            <Button variant="light" disabled={!valid || !!salda.busy} onClick={create}>
              Create job
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function JobCard({
  project,
  salda,
  now,
  keys,
  keysReady,
  available,
}: {
  project: Project;
  salda: Salda;
  now: number;
  keys: ReleaseKeyMap;
  keysReady: boolean;
  available?: number;
}) {
  const { s: send } = useMoney();
  const paid = project.milestones.filter((m) => m.status === "RELEASED").reduce((sum, m) => sum + m.amountEur, 0);
  const total = project.milestones.reduce((sum, m) => sum + m.amountEur, 0);
  const nextIndex = project.milestones.findIndex((m) => m.status !== "RELEASED");
  const pct = total ? (paid / total) * 100 : 0;

  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <Avatar name={project.vendor} size="lg" />
          <div className="min-w-0">
            <h3 className="font-display text-xl font-semibold leading-snug tracking-tight">{project.title}</h3>
            <p className="text-sm text-ink/55">{project.vendor}</p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-2xl font-semibold tabular-nums">{send(paid, 0)}</p>
          <p className="text-xs text-ink/50">of {send(total, 0)} paid</p>
        </div>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-sand-100">
        <div className="h-full rounded-full bg-gradient-to-r from-moss-500 to-moss-700 transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>

      {project.managedHere ? (
        <CheckerStrip project={project} salda={salda} />
      ) : (
        <p className="mt-5 flex gap-2.5 rounded-2xl bg-sand-50/80 px-4 py-3 text-xs leading-relaxed text-ink/60 ring-1 ring-inset ring-sand-200/80">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink/40" />
          <span>
            <strong className="font-semibold text-ink/80">Made on another phone or computer.</strong> You can follow it
            here. Setting money aside, cancelling and sharing links happen on the device that created it. If you have a
            stage&apos;s release key, you can still approve that stage here.
          </span>
        </p>
      )}

      <ol className="relative mt-6 space-y-4 before:absolute before:bottom-6 before:left-[15px] before:top-6 before:w-px before:bg-sand-200">
        {project.milestones.map((m, i) => (
          <StageRow
            key={m.id}
            index={i}
            milestone={m}
            project={project}
            isNext={i === nextIndex}
            salda={salda}
            now={now}
            keys={keys}
            keysReady={keysReady}
            available={available}
          />
        ))}
      </ol>

      {project.vendorToken && <VendorLink project={project} onCopied={() => salda.notify("Link copied")} />}
    </Card>
  );
}

function StageRow({
  index,
  milestone: m,
  project,
  isNext,
  salda,
  now,
  keys,
  keysReady,
  available,
}: {
  index: number;
  milestone: Milestone;
  project: Project;
  isNext: boolean;
  salda: Salda;
  now: number;
  keys: ReleaseKeyMap;
  keysReady: boolean;
  available?: number;
}) {
  const { s: send, l: local } = useMoney();
  const ids = { projectId: project.id, milestoneId: m.id };
  const open = m.status === "LOCKED" || m.status === "PROOF_SUBMITTED";
  // Stages locked before sender-held keys existed were released with a key Salda stored.
  const senderKey = m.keyHolder === "sender";
  const key = senderKey ? releaseKeyFor(keys, m.id, m.paymentHash) : null;
  const missingKey = open && senderKey && keysReady && !key;
  const short = available !== undefined && m.amountEur > available + 1e-9;
  const own = useOwnWallet();
  const [ownBusy, setOwnBusy] = useState(false);
  const ownReady = own.phase === "ready" && !!own.channel?.ready;
  const ownAvailable = own.cfg ? Number(own.spendable) / 1e8 / own.cfg.unitsPerEur : 0;
  const ownShort = m.amountEur > ownAvailable + 1e-9;

  /**
   * Set the stage aside from the sender's own wallet: the release key is made
   * here as always; Salda makes the hold invoice for its hash; this browser pays
   * it from its own channel; Salda confirms the builder's node holds it.
   */
  async function setAsideOwn() {
    let made;
    try {
      made = await createReleaseKey();
    } catch {
      salda.notify("This browser could not make a release key. Try another browser.", "error");
      return;
    }
    saveReleaseKey(m.id, made);
    setOwnBusy(true);
    try {
      const prep = await salda.act({ type: "own_lock_prepare", ...ids, paymentHash: made.paymentHash }, "Locking");
      if (!prep.ok) return;
      const { invoice, amountUnits, maxFeeUnits } = prep.result as { invoice: string; amountUnits: string; maxFeeUnits: string };
      try {
        await own.pay(invoice, BigInt(amountUnits), BigInt(maxFeeUnits), false);
      } catch (err) {
        salda.notify(err instanceof Error ? err.message : "Your wallet could not set this aside.", "error");
        return;
      }
      await salda.act({ type: "own_lock_confirm", ...ids }, "Locking");
    } finally {
      setOwnBusy(false);
    }
  }

  async function setAside() {
    let made;
    try {
      made = await createReleaseKey();
    } catch {
      salda.notify("This browser could not make a release key. Try another browser.", "error");
      return;
    }
    // Saved before the request, so the key survives even if the reply is lost.
    saveReleaseKey(m.id, made);
    await salda.act({ type: "lock_milestone", ...ids, paymentHash: made.paymentHash }, "Locking");
  }

  async function approve() {
    const res = await salda.act(
      { type: "release_milestone", ...ids, ...(key ? { preimage: key.preimage } : {}) },
      "Paying"
    );
    if (res.ok && key) forgetReleaseKey(m.id);
  }

  return (
    <li className="relative flex gap-4">
      <span
        className={cx(
          "relative z-[1] mt-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-white",
          m.status === "RELEASED" && "bg-moss-600 text-white",
          open && "bg-gold-400 text-ink",
          m.status === "REFUNDED" && "bg-clay-100 text-clay-600",
          m.status === "PLANNED" && "bg-sand-100 text-ink/55"
        )}
      >
        {m.status === "RELEASED" ? <Check className="h-4 w-4" /> : open ? <Lock className="h-3.5 w-3.5" /> : index + 1}
      </span>

      <div
        data-tour={open ? "stage-open" : isNext && m.status === "PLANNED" ? "stage-next" : undefined}
        data-tour-job={project.id}
        data-tour-key={open && key ? "here" : undefined}
        className={cx(
          "min-w-0 flex-1 rounded-2xl border p-4 transition",
          open ? "border-gold-400/40 bg-gold-100/40 shadow-soft" : "border-sand-200 bg-white",
          !isNext && m.status === "PLANNED" && "opacity-60"
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{m.title}</p>
            <p className="text-sm tabular-nums text-ink/55">
              {send(m.amountEur)} · {local(m.amountNgn)}
            </p>
          </div>
          <StagePill m={m} />
        </div>

        {open && m.ownWallet && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-moss-700">
            <KeyRound className="h-3.5 w-3.5" /> Set aside from your own wallet
          </p>
        )}

        {open && key && <ReleaseKeyBadge stageKey={key.preimage} vendor={project.vendor} salda={salda} />}

        {open && m.expiresAt && (
          <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-white/70 px-3 py-2 text-sm text-ink/70 ring-1 ring-inset ring-gold-400/30">
            <Clock className="h-4 w-4 shrink-0 text-gold-700" />
            <span>
              Returns to you in{" "}
              <strong className="text-ink">
                <Countdown until={m.expiresAt} now={now} />
              </strong>{" "}
              unless you approve
            </span>
          </p>
        )}

        {m.proof && open && (
          <div className="mt-3 overflow-hidden rounded-xl bg-white ring-1 ring-sand-200">
            {m.proof.photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/proof/${m.proof.photo}`}
                alt={`Proof photo for ${m.title}`}
                className="max-h-64 w-full object-cover"
              />
            )}
            <div className="p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink/45">
                <Camera className="h-3.5 w-3.5" /> Proof from {project.vendor}
              </p>
              <p className="mt-1 text-sm">{m.proof.note}</p>
            </div>
          </div>
        )}

        {open && project.checker?.token && (
          <CheckerAsk project={project} milestone={m} stageKey={key?.preimage ?? null} salda={salda} />
        )}

        {m.status === "REFUNDED" && (
          <p className="mt-3 text-sm text-ink/55">
            {m.refundReason === "expired"
              ? "Time ran out before approval, so the money came back to you."
              : "You cancelled this stage and the money came back to you."}
          </p>
        )}

        {m.status === "RELEASED" && m.receiptId && (
          <p className="mt-3 text-sm text-ink/55">
            {m.review?.verdict === "approved" && m.review.paymentHash === m.paymentHash && m.review.by && (
              <span className="mr-1 inline-flex items-center gap-1 font-semibold text-moss-700">
                <UserRoundCheck className="h-4 w-4" /> Approved by {m.review.by.replace(/\.$/, "")}.
              </span>
            )}
            Paid in {m.latencyMs} ms.{" "}
            <Link href={`/r/${m.receiptId}`} className="font-semibold text-moss-700 underline">
              View receipt
            </Link>
          </p>
        )}

        {isNext && project.managedHere && (m.status === "PLANNED" || m.status === "REFUNDED") && (
          <>
            <Button className="mt-4 w-full" disabled={!!salda.busy || short} onClick={setAside}>
              {m.status === "REFUNDED" ? <RotateCcw className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {m.status === "REFUNDED" ? "Set aside again" : `Set aside ${send(m.amountEur)}`}
            </Button>
            {short && (
              <p className="mt-2 text-xs text-clay-600">You have {send(available!)} available to set aside right now.</p>
            )}
            {ownReady && (
              <Button
                variant="secondary"
                className="mt-2 w-full"
                disabled={!!salda.busy || ownBusy || ownShort}
                onClick={setAsideOwn}
                title={ownShort ? `Your own wallet can send ${send(ownAvailable)} right now` : undefined}
              >
                <KeyRound className="h-4 w-4" />
                {ownBusy ? "Signing in your wallet…" : "Set aside from your own wallet"}
              </Button>
            )}
          </>
        )}

        {missingKey && <MissingKey milestone={m} salda={salda} />}

        {open && missingKey && project.managedHere && (
          <Button
            variant="danger"
            className="mt-3 w-full"
            disabled={!!salda.busy}
            onClick={() => salda.act({ type: "refund_milestone", ...ids }, "Refunding")}
          >
            <Undo2 className="h-4 w-4" />
            Cancel and get it back
          </Button>
        )}

        {open && !missingKey && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              className="min-w-[11rem] flex-[1_1_11rem] whitespace-nowrap"
              disabled={!!salda.busy || (senderKey && !key)}
              onClick={approve}
            >
              <Check className="h-4 w-4" />
              Approve and pay
            </Button>
            {project.managedHere && (
              <Button
                variant="danger"
                className="flex-1 sm:flex-none"
                disabled={!!salda.busy}
                onClick={() => salda.act({ type: "refund_milestone", ...ids }, "Refunding")}
              >
                Cancel
              </Button>
            )}
          </div>
        )}
        {m.status === "LOCKED" && !missingKey && (
          <p className="mt-2 text-xs text-ink/50">
            Waiting for the vendor to send proof. You can approve without it if you have checked the work yourself.
          </p>
        )}
      </div>
    </li>
  );
}

/** Shows that this device holds the stage's release key, with a way to reveal and copy it. */
function ReleaseKeyBadge({ stageKey, vendor, salda }: { stageKey: string; vendor: string; salda: Salda }) {
  const [shown, setShown] = useState(false);
  return (
    <div data-tour="release-key" className="mt-3 overflow-hidden rounded-xl bg-white/70 ring-1 ring-inset ring-moss-200">
      <div className="flex items-center gap-2.5 px-3 py-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-moss-50 text-moss-700 ring-1 ring-inset ring-moss-200">
          <KeyRound className="h-3.5 w-3.5" />
        </span>
        <p className="min-w-0 flex-1 text-sm leading-tight">
          <span className="font-semibold text-moss-800">Release key on this device</span>
          <span className="hidden text-xs text-ink/50 sm:block">Only you can release this money</span>
        </p>
        <button
          type="button"
          aria-expanded={shown}
          aria-label={shown ? "Hide release key" : "Show release key"}
          onClick={() => setShown((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-moss-700 transition hover:bg-moss-50"
        >
          {shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          <span className="sm:hidden">{shown ? "Hide" : "Show"}</span>
          <span className="hidden sm:inline">{shown ? "Hide key" : "Release key"}</span>
        </button>
      </div>
      {shown && (
        <div className="border-t border-moss-200/70 bg-moss-50/40 p-3">
          <p className="break-all rounded-lg bg-ink px-3 py-2.5 font-mono text-[11px] leading-relaxed text-moss-100">
            {stageKey}
          </p>
          <div className="mt-2.5 flex flex-col items-start gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              className={cx(buttonClass("secondary", "sm"), "shrink-0")}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(stageKey);
                  salda.notify("Release key copied");
                } catch {
                  salda.notify("Could not copy. Select the key and copy it by hand.", "error");
                }
              }}
            >
              <Copy className="h-4 w-4" /> Copy key
            </button>
            <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink/55">
              Anyone with this key can pay {vendor} for this stage. Share it only with someone you trust to approve for
              you.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Shown when a stage was set aside from another device, or this browser's storage was cleared. */
function MissingKey({ milestone: m, salda }: { milestone: Milestone; salda: Salda }) {
  const [entering, setEntering] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function useKey() {
    const preimage = value.trim().toLowerCase();
    if (!/^0x[0-9a-f]{64}$/.test(preimage)) {
      setError("A release key starts with 0x followed by 64 letters and numbers.");
      return;
    }
    if ((await hashOfPreimage(preimage)) !== m.paymentHash?.toLowerCase()) {
      setError("This is not the key for this stage.");
      return;
    }
    saveReleaseKey(m.id, { preimage, paymentHash: m.paymentHash!.toLowerCase(), createdAt: new Date().toISOString() });
    salda.notify("Release key added to this device");
  }

  return (
    <div className="mt-3 rounded-xl bg-white/80 p-3.5 ring-1 ring-inset ring-sand-200">
      <div className="flex items-start gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sand-100 text-ink/55">
          <KeyRound className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">The key is on another device</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink/60">
            The release key for this stage is on the device that set it aside. You can still cancel and get the money
            back.
          </p>
        </div>
      </div>
      {entering ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label="Release key"
            placeholder="0x…"
            value={value}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            className="!py-2.5 font-mono text-xs"
          />
          <Button size="sm" className="shrink-0 sm:!min-h-[42px]" disabled={!value.trim()} onClick={useKey}>
            Use this key
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEntering(true)}
          className="mt-2 rounded-lg px-1 py-1 text-xs font-semibold text-moss-700 hover:underline"
        >
          I have the key
        </button>
      )}
      {error && <p className="mt-1.5 text-xs text-clay-600">{error}</p>}
    </div>
  );
}

function StagePill({ m }: { m: Milestone }) {
  switch (m.status) {
    case "LOCKED":
      return <Pill tone="gold">Set aside</Pill>;
    case "PROOF_SUBMITTED":
      return (
        <Pill tone="green">
          <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-moss-500" /> Proof received
        </Pill>
      );
    case "RELEASED":
      return <Pill tone="green">Paid</Pill>;
    case "REFUNDED":
      return <Pill tone="red">Returned</Pill>;
    default:
      return <Pill>Not started</Pill>;
  }
}

function VendorLink({ project, onCopied }: { project: Project; onCopied: () => void }) {
  const [origin, setOrigin] = useState("");
  const [local, setLocal] = useState(false);
  useEffect(() => {
    setOrigin(window.location.origin);
    setLocal(["localhost", "127.0.0.1"].includes(window.location.hostname));
  }, []);

  const url = `${origin}/v/${project.vendorToken}`;
  const message = `Hello ${project.vendor}, I am paying for "${project.title}" through Salda. Open this link to see the money waiting for you and to send proof when each stage is done: ${url}`;

  return (
    <div data-tour="vendor-link" data-tour-job={project.id} className="mt-6 rounded-2xl border border-sand-200 bg-sand-50/60 p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-moss-700 ring-1 ring-sand-200">
          <ShieldCheck className="h-[18px] w-[18px]" />
        </span>
        <div>
          <p className="text-sm font-semibold">Share the job with {project.vendor}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink/55">
            No account needed. They see the money waiting and send a photo when a stage is done. Each stage waits{" "}
            {duration(project.windowSec * 1000)} for approval.
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={whatsappUrl(message)} target="_blank" rel="noreferrer" className={buttonClass("primary", "sm")}>
          <MessageCircle className="h-4 w-4" /> Share on WhatsApp
        </a>
        <button
          type="button"
          className={buttonClass("secondary", "sm")}
          onClick={async () => {
            await navigator.clipboard?.writeText(url);
            onCopied();
          }}
        >
          <Copy className="h-4 w-4" /> Copy link
        </button>
        <a href={`/v/${project.vendorToken}`} target="_blank" rel="noreferrer" className={buttonClass("ghost", "sm")}>
          Open vendor view
        </a>
      </div>
      {local && (
        <p className="mt-2 text-xs text-gold-700">
          You are on localhost, so this link only works on this computer. To open it on a phone, load Salda through this
          computer&apos;s network address instead.
        </p>
      )}
    </div>
  );
}

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] || name;

/** In the new-job form: optionally name someone at home who checks the work. */
function CheckerChoice({
  on,
  onToggle,
  name,
  setName,
  relationship,
  setRelationship,
}: {
  on: boolean;
  onToggle: (v: boolean) => void;
  name: string;
  setName: (v: string) => void;
  relationship: string;
  setRelationship: (v: string) => void;
}) {
  const { corridor } = useMoney();
  return (
    <div className={cx("rounded-2xl border p-4 transition", on ? "border-moss-200 bg-moss-50/40" : "border-sand-200 bg-sand-50/50")}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-moss-700 ring-1 ring-inset ring-moss-100">
          <UserRoundCheck className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Someone at home to check the work</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink/55">
            {corridor.project.roofLine} A relative nearby can look, then approve and pay for you from a private link.
            You can still approve yourself.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Ask someone at home to check the work"
          onClick={() => onToggle(!on)}
          className={cx(
            "relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition",
            on ? "bg-moss-600" : "bg-sand-300"
          )}
        >
          <span
            className={cx(
              "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all",
              on ? "left-[22px]" : "left-0.5"
            )}
          />
        </button>
      </div>
      {on && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Their name">
            <Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Who they are to you (optional)">
            <Input
              value={relationship}
              maxLength={40}
              placeholder={`e.g. ${corridor.people.checker.relationship}`}
              onChange={(e) => setRelationship(e.target.value)}
            />
          </Field>
        </div>
      )}
    </div>
  );
}

/** On a job: who checks the work, with a way to add, change or remove them. */
function CheckerStrip({ project, salda }: { project: Project; salda: Salda }) {
  const checker = project.checker;
  const { corridor } = useMoney();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(checker?.name ?? corridor.people.checker.name);
  const [relationship, setRelationship] = useState(checker?.relationship ?? corridor.people.checker.relationship);

  async function save() {
    const res = await salda.act({ type: "set_checker", projectId: project.id, name, relationship }, "Saving");
    if (res.ok) {
      setEditing(false);
      salda.notify(checker ? `${firstNameOf(name)} will check the work now. Old links stop working.` : `${firstNameOf(name)} will check the work`);
    }
  }

  async function remove() {
    const res = await salda.act({ type: "remove_checker", projectId: project.id }, "Saving");
    if (res.ok) salda.notify(`${firstNameOf(checker!.name)}'s link no longer works`);
  }

  if (editing) {
    return (
      <div className="mt-5 animate-rise rounded-2xl border border-moss-200 bg-moss-50/40 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <UserRoundCheck className="h-4 w-4 text-moss-700" />
          {checker ? "Change who checks the work" : "Someone at home to check the work"}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="Their name">
            <Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Who they are to you (optional)">
            <Input value={relationship} maxLength={40} placeholder={`e.g. ${corridor.people.checker.relationship}`} onChange={(e) => setRelationship(e.target.value)} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" disabled={!name.trim() || !!salda.busy} onClick={save}>
            Save
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
        {checker && (
          <p className="mt-2 text-xs text-ink/50">Saving makes a new private link. Links you sent before stop working.</p>
        )}
      </div>
    );
  }

  if (!checker) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        data-tour="checker"
        data-tour-job={project.id}
        className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-dashed border-sand-300 bg-sand-50/50 px-4 py-3 text-left transition hover:border-moss-300 hover:bg-white"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-moss-700 ring-1 ring-sand-200">
          <UserRoundPlus className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-ink/80">Add someone at home to check the work</span>
          <span className="block text-xs text-ink/50">They look at it for you and can approve from a private link.</span>
        </span>
      </button>
    );
  }

  return (
    <div data-tour="checker" data-tour-job={project.id} className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-sand-50/70 px-4 py-3 ring-1 ring-inset ring-sand-200/80">
      <div className="relative">
        <Avatar name={checker.name} size="md" />
        <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-moss-600 text-white ring-2 ring-white">
          <Check className="h-2.5 w-2.5" />
        </span>
      </div>
      <div className="min-w-[11rem] flex-1">
        <p className="text-sm font-semibold leading-tight">{checker.name} checks the work for you</p>
        <p className="mt-0.5 text-xs text-ink/55">
          {checker.relationship ? `${checker.relationship} · ` : ""}approves from a private link when you ask
        </p>
      </div>
      <div className="-my-1 ml-auto flex shrink-0 gap-1">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-moss-700 transition hover:bg-white"
        >
          Change
        </button>
        <button
          type="button"
          disabled={!!salda.busy}
          onClick={remove}
          className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink/50 transition hover:bg-white hover:text-clay-600 disabled:opacity-50"
        >
          Remove
        </button>
      </div>
    </div>
  );
}

/**
 * On a set-aside stage: ask the checker to look, and see what they said. The
 * link is built here, in the browser, with the release key in its fragment; the
 * server is told only that the sender asked.
 */
function CheckerAsk({
  project,
  milestone: m,
  stageKey,
  salda,
}: {
  project: Project;
  milestone: Milestone;
  stageKey: string | null;
  salda: Salda;
}) {
  const checker = project.checker!;
  const first = firstNameOf(checker.name);
  const { l: local } = useMoney();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const review = m.review && m.review.paymentHash === m.paymentHash ? m.review : undefined;

  const url = stageKey && origin && checker.token ? checkerLink(origin, checker.token, m.id, stageKey) : "";
  const message = `Hi ${first}, could you check the work on "${project.title}" for me? ${project.vendor} says "${m.title}" is ready. If it is done, you can approve and pay them ${local(m.amountNgn)} from this link. It is private, please do not forward it: ${url}`;
  const recordAsked = () => {
    if (!review?.askedAt) void salda.act({ type: "checker_asked", projectId: project.id, milestoneId: m.id }, "Saving");
  };

  // The link carries the release key, so it goes through the device's own share
  // menu (straight to WhatsApp or whichever app is picked), never through a web
  // address such as wa.me that would put the key on someone else's server.
  async function send() {
    if (!url) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: message });
        recordAsked();
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") salda.notify("Could not open the share menu. Use Copy message.", "error");
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(message);
      salda.notify(`Message for ${first} copied. Paste it into WhatsApp.`);
      recordAsked();
    } catch {
      salda.notify("Could not copy the message", "error");
    }
  }

  let status: { tone: "neutral" | "gold" | "clay"; text: string };
  if (review?.verdict === "not_yet") status = { tone: "clay", text: `${first} says not yet` };
  else if (review?.openedAt) status = { tone: "gold", text: `${first} opened the link at ${clock(review.openedAt)}` };
  else if (review?.askedAt) status = { tone: "gold", text: `Asked at ${clock(review.askedAt)}. Waiting for ${first} to open it.` };
  else status = { tone: "neutral", text: `Cannot get there yourself? ${first} can look at the work and approve for you.` };

  return (
    <div className="mt-3 overflow-hidden rounded-xl bg-white/80 ring-1 ring-inset ring-sand-200">
      <div className="flex items-start gap-2.5 p-3">
        <Avatar name={checker.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">
            {review ? `${first} is checking` : `Ask ${first} to check`}
          </p>
          <p
            className={cx(
              "mt-0.5 flex items-center gap-1.5 text-xs leading-relaxed",
              status.tone === "clay" ? "font-semibold text-clay-600" : status.tone === "gold" ? "text-gold-700" : "text-ink/55"
            )}
          >
            {status.tone === "gold" && <span className="h-1.5 w-1.5 shrink-0 animate-pulse-dot rounded-full bg-gold-400" />}
            {status.text}
          </p>
        </div>
      </div>

      {review?.verdict === "not_yet" && review.note && (
        <div className="px-3 pb-3">
          <p className="rounded-2xl rounded-tl-md bg-clay-100/70 px-3.5 py-2.5 text-sm text-ink/80">“{review.note}”</p>
          <p className="mt-1 pl-1 text-[11px] text-ink/45">
            {first}
            {review.verdictAt ? ` · ${clock(review.verdictAt)}` : ""} · Nothing was paid. The money is still set aside.
          </p>
        </div>
      )}

      <div className="border-t border-sand-200/80 bg-sand-50/50 p-3">
        {stageKey ? (
          <>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!url}
                onClick={send}
                className={cx(buttonClass("secondary", "sm"), "min-w-0 max-w-full flex-[1_1_10rem] text-center")}
              >
                <MessageCircle className="h-4 w-4 shrink-0 text-moss-600" /> {review?.askedAt ? "Send the link again" : `Send ${first} the link`}
              </button>
              <button
                type="button"
                aria-label={`Copy link for ${first}`}
                className={cx(buttonClass("secondary", "sm"), "flex-[1_1_7rem] whitespace-nowrap")}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    salda.notify(`Link for ${first} copied`);
                    recordAsked();
                  } catch {
                    salda.notify("Could not copy the link", "error");
                  }
                }}
              >
                <Copy className="h-4 w-4" /> Copy link
              </button>
            </div>
            <p className="mt-2 flex gap-1.5 text-[11px] leading-relaxed text-ink/50">
              <KeyRound className="mt-0.5 h-3 w-3 shrink-0 text-moss-600" />
              <span>
                The link carries this stage&apos;s release key, so {first} can pay {project.vendor} for you. It goes
                through your phone&apos;s share menu or clipboard, not through Salda or a web link, and Salda sees the key
                only when someone approves. Send it only to {first}.
              </span>
            </p>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-ink/55">
            To ask {first}, open Salda on the device that set this stage aside. The link needs the release key kept there.
          </p>
        )}
      </div>
    </div>
  );
}
