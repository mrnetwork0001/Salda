"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Clock, Copy, Lock, MessageCircle, Plus, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { duration, eur, ngn, whatsappUrl } from "@/lib/format";
import type { Milestone, Project, SenderView } from "@/lib/types";
import { Button, buttonClass, Card, Countdown, cx, Field, Input, inputClass, Pill, useServerNow } from "./ui";
import type { Salda } from "./use-salda";

const WINDOWS = [
  { sec: 120, label: "2 minutes (demo)" },
  { sec: 3600, label: "1 hour" },
  { sec: 86_400, label: "24 hours" },
  { sec: 259_200, label: "3 days" },
];

const SAMPLE_STAGES = [
  { title: "Materials delivered", amountEur: "150" },
  { title: "Labour: roof fitted", amountEur: "90" },
  { title: "Final check", amountEur: "40" },
];

export function ProtectedPanel({ salda, state }: { salda: Salda; state: SenderView }) {
  const [creating, setCreating] = useState(state.projects.length === 0);
  const now = useServerNow(state.now);

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-moss-800 p-5 text-white shadow-card">
        <div className="flex gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-moss-200" />
          <div>
            <h2 className="font-display text-xl font-semibold">Pay only when the work is done</h2>
            <p className="mt-1 text-sm leading-relaxed text-white/75">
              Set money aside for a builder, landlord or supplier. They can see it is waiting for them, but cannot take
              it until you approve. If you do not approve in time, it comes back to you automatically.
            </p>
          </div>
        </div>
      </section>

      {creating ? (
        <NewJobForm salda={salda} onDone={() => setCreating(false)} canCancel={state.projects.length > 0} />
      ) : (
        <Button variant="secondary" className="w-full" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" /> New protected job
        </Button>
      )}

      {state.projects.map((project) => (
        <JobCard key={project.id} project={project} salda={salda} now={now} />
      ))}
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
      <h3 className="font-display text-lg font-semibold">New protected job</h3>
      <div className="mt-4 space-y-4">
        <Field label="What is the job?">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Who is doing it?">
          <Input value={vendor} onChange={(e) => setVendor(e.target.value)} />
        </Field>

        <div>
          <span className="text-sm font-medium text-ink/80">Stages</span>
          <p className="mt-0.5 text-xs text-ink/55">
            Split the job so only one stage of money is set aside at a time.
          </p>
          <div className="mt-2 space-y-2">
            {stages.map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand-100 text-xs font-semibold text-ink/60">
                  {i + 1}
                </span>
                <Input
                  aria-label={`Stage ${i + 1} name`}
                  value={s.title}
                  onChange={(e) => update(i, { title: e.target.value })}
                  className="min-w-0 flex-1"
                />
                <div className="relative w-24 shrink-0">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/50">€</span>
                  <Input
                    aria-label={`Stage ${i + 1} amount in euros`}
                    type="number"
                    inputMode="decimal"
                    min="1"
                    max="500"
                    value={s.amountEur}
                    onChange={(e) => update(i, { amountEur: e.target.value })}
                    className="pl-7"
                  />
                </div>
                <button
                  type="button"
                  aria-label={`Remove stage ${i + 1}`}
                  disabled={stages.length === 1}
                  onClick={() => setStages((list) => list.filter((_, j) => j !== i))}
                  className="rounded-lg p-2 text-ink/40 hover:bg-sand-100 hover:text-clay-600 disabled:opacity-30"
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
              className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-moss-700"
            >
              <Plus className="h-4 w-4" /> Add a stage
            </button>
          )}
        </div>

        <Field
          label="How long can each stage wait for your approval?"
          hint="When this time runs out, that stage's money returns to you."
        >
          <select value={windowSec} onChange={(e) => setWindowSec(Number(e.target.value))} className={inputClass}>
            {WINDOWS.map((w) => (
              <option key={w.sec} value={w.sec}>
                {w.label}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex items-center justify-between rounded-xl bg-sand-50 px-4 py-3 text-sm">
          <span className="text-ink/70">Job total</span>
          <span className="font-semibold tabular-nums">{eur(total)}</span>
        </div>

        <div className="flex gap-2">
          {canCancel && (
            <Button variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button className="flex-1" disabled={!valid || !!salda.busy} onClick={create}>
            Create job
          </Button>
        </div>
        <p className="text-xs text-ink/55">Nothing is set aside yet. You lock each stage when you are ready.</p>
      </div>
    </Card>
  );
}

function JobCard({ project, salda, now }: { project: Project; salda: Salda; now: number }) {
  const paid = project.milestones.filter((m) => m.status === "RELEASED").reduce((sum, m) => sum + m.amountEur, 0);
  const total = project.milestones.reduce((sum, m) => sum + m.amountEur, 0);
  const nextIndex = project.milestones.findIndex((m) => m.status !== "RELEASED");

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold leading-snug">{project.title}</h3>
          <p className="text-sm text-ink/60">{project.vendor}</p>
        </div>
        <p className="shrink-0 text-right text-sm tabular-nums text-ink/60">
          <strong className="text-ink">{eur(paid, 0)}</strong> of {eur(total, 0)} paid
        </p>
      </div>

      <ol className="mt-4 space-y-3">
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
    <li
      className={cx(
        "rounded-xl border p-4",
        open ? "border-moss-200 bg-moss-50/60" : "border-sand-200 bg-white",
        !isNext && m.status === "PLANNED" && "opacity-60"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cx(
              "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
              m.status === "RELEASED" ? "bg-moss-600 text-white" : "bg-sand-100 text-ink/60"
            )}
          >
            {m.status === "RELEASED" ? <Check className="h-3.5 w-3.5" /> : index + 1}
          </span>
          <div className="min-w-0">
            <p className="font-medium leading-snug">{m.title}</p>
            <p className="text-sm tabular-nums text-ink/60">
              {eur(m.amountEur)} · {ngn(m.amountNgn)}
            </p>
          </div>
        </div>
        <StagePill m={m} />
      </div>

      {open && m.expiresAt && (
        <p className="mt-3 flex items-start gap-1.5 text-sm text-ink/70">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-ink/45" />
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
        <div className="mt-3 rounded-lg bg-white p-3 ring-1 ring-sand-200">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">Proof from {project.vendor}</p>
          <p className="mt-1 text-sm">{m.proof.note}</p>
          {m.proof.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/proof/${m.proof.photo}`}
              alt={`Proof photo for ${m.title}`}
              className="mt-2 max-h-56 w-full rounded-lg object-cover"
            />
          )}
        </div>
      )}

      {m.status === "REFUNDED" && (
        <p className="mt-3 text-sm text-ink/60">
          {m.refundReason === "expired"
            ? "Time ran out before approval, so the money came back to you."
            : "You cancelled this stage and the money came back to you."}
        </p>
      )}

      {m.status === "RELEASED" && m.receiptId && (
        <p className="mt-3 text-sm text-ink/60">
          Paid in {m.latencyMs} ms.{" "}
          <Link href={`/r/${m.receiptId}`} className="font-semibold text-moss-700 underline">
            View receipt
          </Link>
        </p>
      )}

      {isNext && (m.status === "PLANNED" || m.status === "REFUNDED") && (
        <Button
          className="mt-3 w-full"
          disabled={!!salda.busy}
          onClick={() => salda.act({ type: "lock_milestone", ...ids }, "Locking")}
        >
          {m.status === "REFUNDED" ? <RotateCcw className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          {m.status === "REFUNDED" ? "Set aside again" : `Set aside ${eur(m.amountEur)}`}
        </Button>
      )}

      {open && (
        <div className="mt-3 flex gap-2">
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
        <p className="mt-2 text-xs text-ink/55">
          Waiting for the vendor to send proof. You can approve without it if you have checked the work yourself.
        </p>
      )}
    </li>
  );
}

function StagePill({ m }: { m: Milestone }) {
  switch (m.status) {
    case "LOCKED":
      return <Pill tone="gold">Set aside</Pill>;
    case "PROOF_SUBMITTED":
      return <Pill tone="green">Proof received</Pill>;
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
    <div className="mt-4 rounded-xl bg-sand-50 p-4">
      <p className="text-sm font-semibold">Vendor&apos;s link</p>
      <p className="mt-0.5 text-xs text-ink/55">
        No account needed. They see the money waiting and send a photo when a stage is done. Each stage waits{" "}
        {duration(project.windowSec * 1000)} for approval.
      </p>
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
