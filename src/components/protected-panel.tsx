"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BadgeCheck,
  Camera,
  Check,
  Clock,
  Copy,
  House,
  Lock,
  MessageCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Undo2,
} from "lucide-react";
import { duration, eur, ngn, whatsappUrl } from "@/lib/format";
import type { Milestone, Project, SenderView } from "@/lib/types";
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
import type { Salda } from "./use-salda";

const WINDOWS = [
  { sec: 120, label: "2 min", note: "demo" },
  { sec: 3600, label: "1 hour" },
  { sec: 86_400, label: "24 hours" },
  { sec: 259_200, label: "3 days" },
];

const SAMPLE_STAGES = [
  { title: "Materials delivered", amountEur: "150" },
  { title: "Labour: roof fitted", amountEur: "90" },
  { title: "Final check", amountEur: "40" },
];

const STEPS = [
  { icon: Lock, title: "You set it aside", body: "The builder can see the money is there. Nobody can spend it." },
  { icon: Camera, title: "They send proof", body: "A photo from their phone when the stage is done. No account needed." },
  { icon: BadgeCheck, title: "You approve, they're paid", body: "It arrives in about a second. Each stage has its own receipt." },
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
  const now = useServerNow(state.now);
  const all = state.projects.flatMap((p) => p.milestones);
  const sum = (status: Milestone["status"][]) =>
    all.filter((m) => status.includes(m.status)).reduce((s, m) => s + m.amountEur, 0);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <section className="hero-surface relative overflow-hidden rounded-[28px] p-6 text-white shadow-lift sm:p-8">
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
            <p className="mt-4 flex items-center gap-2 text-xs text-white/55">
              <Undo2 className="h-3.5 w-3.5 text-gold-400" /> No approval before the deadline? The money returns to
              you on its own.
            </p>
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
          <JobCard key={project.id} project={project} salda={salda} now={now} />
        ))}

        {!creating && state.projects.length === 0 && (
          <EmptyState icon={House} title="No jobs yet">
            Create one for the next thing you are paying for at home.
          </EmptyState>
        )}
      </div>

      <aside className="space-y-6 xl:sticky xl:top-28 xl:self-start">
        <Card className="!p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Your protection</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <Stat icon={Lock} label="Set aside now" value={eur(sum(["LOCKED", "PROOF_SUBMITTED"]), 0)} />
            <Stat icon={BadgeCheck} label="Paid for work" value={eur(sum(["RELEASED"]), 0)} />
            <Stat icon={RotateCcw} label="Came back" value={eur(sum(["REFUNDED"]), 0)} />
            <Stat icon={House} label="Jobs" value={String(state.projects.length)} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-ink/45">
            Money set aside is held on its way to the builder and stays yours until you approve. In this version Salda keeps the release key and follows only your instruction.
          </p>
        </Card>
        <StoryLinks current="project" state={state} onNavigate={onNavigate} />
      </aside>
    </div>
  );
}

function NewJobForm({ salda, onDone, canCancel }: { salda: Salda; onDone: () => void; canCancel: boolean }) {
  const [title, setTitle] = useState("New roof, family house in Lekki");
  const [vendor, setVendor] = useState("Chinedu Building Supplies");
  const [windowSec, setWindowSec] = useState(120);
  const [stages, setStages] = useState(SAMPLE_STAGES);

  const total = stages.reduce((sum, s) => sum + (Number(s.amountEur) || 0), 0);
  const valid = stages.every((s) => s.title.trim() && Number(s.amountEur) >= 1 && Number(s.amountEur) <= 500);
  const update = (i: number, patch: Partial<(typeof stages)[number]>) =>
    setStages((list) => list.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  async function create() {
    const res = await salda.act(
      {
        type: "create_project",
        title,
        vendor,
        windowSec,
        stages: stages.map((s) => ({ title: s.title, amountEur: Number(s.amountEur) })),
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
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/45">€</span>
                  <Input
                    aria-label={`Stage ${i + 1} amount in euros`}
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max="500"
                    value={s.amountEur}
                    onChange={(e) => update(i, { amountEur: e.target.value })}
                    className="!py-2.5 pl-7 font-semibold tabular-nums"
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
              onClick={() => setStages((list) => [...list, { title: "", amountEur: "" }])}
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

        <div className="flex flex-col gap-3 rounded-2xl bg-ink p-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-white/55">Job total</p>
            <p className="font-display text-2xl font-semibold tabular-nums">{eur(total)}</p>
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

function JobCard({ project, salda, now }: { project: Project; salda: Salda; now: number }) {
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
          <p className="font-display text-2xl font-semibold tabular-nums">{eur(paid, 0)}</p>
          <p className="text-xs text-ink/50">of {eur(total, 0)} paid</p>
        </div>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-sand-100">
        <div className="h-full rounded-full bg-gradient-to-r from-moss-500 to-moss-700 transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>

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
          />
        ))}
      </ol>

      <VendorLink project={project} onCopied={() => salda.notify("Link copied")} />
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
}: {
  index: number;
  milestone: Milestone;
  project: Project;
  isNext: boolean;
  salda: Salda;
  now: number;
}) {
  const ids = { projectId: project.id, milestoneId: m.id };
  const open = m.status === "LOCKED" || m.status === "PROOF_SUBMITTED";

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
              {eur(m.amountEur)} · {ngn(m.amountNgn)}
            </p>
          </div>
          <StagePill m={m} />
        </div>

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

        {m.status === "REFUNDED" && (
          <p className="mt-3 text-sm text-ink/55">
            {m.refundReason === "expired"
              ? "Time ran out before approval, so the money came back to you."
              : "You cancelled this stage and the money came back to you."}
          </p>
        )}

        {m.status === "RELEASED" && m.receiptId && (
          <p className="mt-3 text-sm text-ink/55">
            Paid in {m.latencyMs} ms.{" "}
            <Link href={`/r/${m.receiptId}`} className="font-semibold text-moss-700 underline">
              View receipt
            </Link>
          </p>
        )}

        {isNext && (m.status === "PLANNED" || m.status === "REFUNDED") && (
          <Button
            className="mt-4 w-full"
            disabled={!!salda.busy}
            onClick={() => salda.act({ type: "lock_milestone", ...ids }, "Locking")}
          >
            {m.status === "REFUNDED" ? <RotateCcw className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            {m.status === "REFUNDED" ? "Set aside again" : `Set aside ${eur(m.amountEur)}`}
          </Button>
        )}

        {open && (
          <div className="mt-4 flex gap-2">
            <Button
              className="flex-1"
              disabled={!!salda.busy}
              onClick={() => salda.act({ type: "release_milestone", ...ids }, "Paying")}
            >
              <Check className="h-4 w-4" />
              Approve and pay
            </Button>
            <Button
              variant="danger"
              disabled={!!salda.busy}
              onClick={() => salda.act({ type: "refund_milestone", ...ids }, "Refunding")}
            >
              Cancel
            </Button>
          </div>
        )}
        {m.status === "LOCKED" && (
          <p className="mt-2 text-xs text-ink/50">
            Waiting for the vendor to send proof. You can approve without it if you have checked the work yourself.
          </p>
        )}
      </div>
    </li>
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
    <div className="mt-6 rounded-2xl border border-sand-200 bg-sand-50/60 p-4">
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
