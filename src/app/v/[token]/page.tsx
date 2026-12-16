"use client";

import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { Camera, Check, Clock, Lock, ShieldCheck } from "lucide-react";
import { Button, Countdown, cx, Logo, ModeBadge, Pill, Toast, useServerNow } from "@/components/ui";
import { MoneyProvider, useMoney } from "@/components/use-money";
import { moneyOf, rateSourceLine } from "@/lib/corridors";
import type { Milestone, VendorView } from "@/lib/types";
import { EarlyClaim } from "./early-claim";

/** Shrink a phone photo in the browser so the upload is small and fast on mobile data. */
async function compressPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export default function VendorPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [view, setView] = useState<VendorView | null>(null);
  const [missing, setMissing] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error" } | null>(null);
  const seenPaid = useRef<Set<string> | null>(null);

  useEffect(() => {
    let stopped = false;
    async function load() {
      try {
        const res = await fetch(`/api/vendor/${token}`, { cache: "no-store" });
        if (res.status === 404) return setMissing(true);
        if (res.ok && !stopped) setView((await res.json()) as VendorView);
      } catch {
        // Keep showing the last known state; the next poll retries.
      }
    }
    void load();
    const timer = setInterval(load, 2000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [token]);

  // Announce a payment the moment it lands while this page is open.
  useEffect(() => {
    if (!view) return;
    const paid = new Set(view.project.milestones.filter((m) => m.status === "RELEASED").map((m) => m.id));
    if (seenPaid.current) {
      const fresh = view.project.milestones.find((m) => paid.has(m.id) && !seenPaid.current!.has(m.id));
      if (fresh) setToast({ message: `${moneyOf(view).l(fresh.amountNgn)} has been paid to you`, tone: "ok" });
    }
    seenPaid.current = paid;
  }, [view]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  if (missing) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <Logo />
        <h1 className="font-display text-2xl font-semibold">This link is not valid</h1>
        <p className="max-w-xs text-sm text-ink/60">Ask the person paying you to send the link again.</p>
      </main>
    );
  }
  if (!view) {
    return (
      <main className="flex min-h-screen items-center justify-center text-sm text-ink/60">Loading…</main>
    );
  }

  return <VendorScreen token={token} view={view} setView={setView} toast={toast} setToast={setToast} />;
}

function VendorScreen({
  token,
  view,
  setView,
  toast,
  setToast,
}: {
  token: string;
  view: VendorView;
  setView: (v: VendorView) => void;
  toast: { message: string; tone: "ok" | "error" } | null;
  setToast: (t: { message: string; tone: "ok" | "error" }) => void;
}) {
  const now = useServerNow(view.now);
  // The job's corridor: naira and euros for Lagos, rupiah and ringgit for Surabaya.
  const mo = moneyOf(view);
  const { project } = view;
  const waiting = project.milestones.filter((m) => m.status === "LOCKED" || m.status === "PROOF_SUBMITTED");
  const waitingEur = waiting.reduce((sum, m) => sum + m.amountEur, 0);
  const paidEur = project.milestones.filter((m) => m.status === "RELEASED").reduce((sum, m) => sum + m.amountEur, 0);

  return (
    <MoneyProvider value={mo}>
      <div className="min-h-screen pb-12">
        <header className="border-b border-sand-200 bg-paper">
          <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
            <Logo />
            <ModeBadge mode={view.mode} />
          </div>
        </header>

        <main className="mx-auto max-w-lg space-y-5 px-4 pt-5">
          <div>
            <p className="text-sm text-ink/60">Payment for</p>
            <h1 className="font-display text-2xl font-semibold leading-tight">{project.title}</h1>
            <p className="mt-0.5 text-sm text-ink/60">To: {project.vendor}</p>
          </div>

          <section
            className={cx(
              "rounded-2xl p-5 text-white shadow-lift",
              waitingEur > 0 ? "bg-moss-700" : "bg-ink"
            )}
          >
            {waitingEur > 0 ? (
              <>
                <p className="flex items-center gap-2 text-sm font-semibold text-moss-100">
                  <Lock className="h-4 w-4" /> Set aside and waiting for you
                </p>
                <p className="mt-2 font-display text-4xl font-semibold tabular-nums">{mo.lOfEur(waitingEur)}</p>
                <p className="mt-1 text-sm text-white/70">{mo.s(waitingEur)} is set aside for this stage</p>
                <p className="mt-3 text-sm leading-relaxed text-white/80">
                  The money has left the customer&apos;s spending balance and is held for you, so they cannot spend it
                  elsewhere. It is paid to you when they approve your work, or goes back to them if they cancel or the
                  time runs out.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-white/70">Nothing is set aside right now</p>
                <p className="mt-2 text-sm leading-relaxed text-white/80">
                  {paidEur > 0
                    ? "The customer has not set aside money for the next stage yet. You will see it here when they do."
                    : "The customer has not set aside any money yet. Wait until you see it here before you start work."}
                </p>
              </>
            )}
            {paidEur > 0 && (
              <p className="mt-4 border-t border-white/15 pt-3 text-sm text-white/80">
                Paid to you so far: <strong className="text-white">{mo.lOfEur(paidEur)}</strong> ({mo.s(paidEur)})
              </p>
            )}
          </section>

          <ol className="space-y-3">
            {project.milestones.map((m, i) => (
              <VendorStage
                key={m.id}
                index={i}
                milestone={m}
                token={token}
                now={now}
                eurNgn={view.eurNgn}
                mode={view.mode}
                onUpdated={setView}
                onError={(message) => setToast({ message, tone: "error" })}
                onSent={() => setToast({ message: "Proof sent to the customer", tone: "ok" })}
              />
            ))}
          </ol>

          <p className="flex gap-2 rounded-xl bg-sand-100 p-4 text-xs leading-relaxed text-ink/60">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-moss-600" />
            <span>
              Amounts in {mo.local.name} use {view.rate?.live ? "the live rate" : "an indicative rate"} of {mo.rate} ({rateSourceLine(view.rate)}).{" "}
              {view.mode === "sim"
                ? "This is a demonstration running on simulated payments: no real money is involved."
                : `This demo runs on a test network, so no real ${mo.local.name} is paid out. On mainnet, cash-out to a bank account goes through a licensed payout partner.`}
            </span>
          </p>
        </main>

        {toast && <Toast message={toast.message} tone={toast.tone} />}
      </div>
    </MoneyProvider>
  );
}

function VendorStage({
  index,
  milestone: m,
  token,
  now,
  eurNgn,
  mode,
  onUpdated,
  onError,
  onSent,
}: {
  index: number;
  milestone: Milestone;
  token: string;
  now: number;
  eurNgn: number;
  mode: VendorView["mode"];
  onUpdated: (v: VendorView) => void;
  onError: (message: string) => void;
  onSent: () => void;
}) {
  const mo = useMoney();
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      setPhoto(await compressPhoto(file));
    } catch {
      onError("That photo could not be read. Try another one.");
    }
  }

  async function send() {
    setSending(true);
    try {
      const res = await fetch(`/api/vendor/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ milestoneId: m.id, note, photo }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; state?: VendorView };
      if (!data.ok) return onError(data.error || "Could not send proof");
      if (data.state) onUpdated(data.state);
      setPhoto(null);
      setNote("");
      onSent();
    } catch {
      onError("Could not send. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  const open = m.status === "LOCKED" || m.status === "PROOF_SUBMITTED";

  return (
    <li className={cx("rounded-2xl border bg-white p-4 shadow-card", open ? "border-moss-200" : "border-sand-200")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/45">Stage {index + 1}</p>
          <p className="font-medium">{m.title}</p>
          <p className="text-sm tabular-nums text-ink/60">
            {mo.lOfEur(m.amountEur)} · {mo.s(m.amountEur)}
          </p>
        </div>
        {m.status === "PLANNED" && <Pill>Not set aside yet</Pill>}
        {m.status === "LOCKED" && <Pill tone="gold">Waiting for your proof</Pill>}
        {m.status === "PROOF_SUBMITTED" && <Pill tone="green">Proof sent</Pill>}
        {m.status === "RELEASED" && (
          <Pill tone="green">
            <Check className="h-3 w-3" /> Paid
          </Pill>
        )}
        {m.status === "REFUNDED" && <Pill tone="red">Returned to customer</Pill>}
      </div>

      {open && m.expiresAt && (
        <p className="mt-3 flex items-start gap-1.5 text-sm text-ink/70">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-ink/45" />
          <span>
            Customer must approve within{" "}
            <strong className="text-ink">
              <Countdown until={m.expiresAt} now={now} />
            </strong>
          </span>
        </p>
      )}

      {m.status === "PROOF_SUBMITTED" && m.proof && (
        <div className="mt-3 rounded-xl bg-moss-50 p-3 text-sm">
          <p className="font-medium text-moss-900">You sent: {m.proof.note}</p>
          {m.proof.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/proof/${m.proof.photo}`} alt="Your proof photo" className="mt-2 max-h-48 w-full rounded-lg object-cover" />
          )}
          <p className="mt-2 text-xs text-moss-800/70">Waiting for the customer to approve.</p>
        </div>
      )}

      {m.status === "LOCKED" && (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-medium">Finished this stage? Show the customer.</p>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void pickPhoto(e.target.files?.[0])}
          />
          {photo ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="Selected proof photo" className="max-h-56 w-full rounded-xl object-cover" />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="absolute bottom-2 right-2 rounded-lg bg-white/90 px-3 py-1.5 text-xs font-semibold"
              >
                Change photo
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-sand-300 py-6 text-sm font-medium text-ink/60 hover:bg-sand-50"
            >
              <Camera className="h-6 w-6" />
              Take or choose a photo
            </button>
          )}
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Short note, e.g. 40 roofing sheets delivered"
            className="w-full rounded-xl border border-sand-300 px-3.5 py-2.5"
            maxLength={280}
          />
          <Button className="w-full" disabled={sending || (!photo && !note.trim())} onClick={send}>
            {sending ? "Sending…" : "Send proof to customer"}
          </Button>
        </div>
      )}

      {open && (
        <div className="mt-4">
          <EarlyClaim
            token={token}
            milestone={m}
            eurNgn={eurNgn}
            mode={mode}
            onUpdated={onUpdated}
            onError={onError}
          />
        </div>
      )}

      {m.status === "RELEASED" && m.receiptId && (
        <p className="mt-3 text-sm text-ink/60">
          Paid in {m.latencyMs} ms.{" "}
          <Link href={`/r/${m.receiptId}`} className="font-semibold text-moss-700 underline">
            View receipt
          </Link>
        </p>
      )}
      {m.status === "REFUNDED" && (
        <p className="mt-3 text-sm text-ink/60">
          {m.refundReason === "expired"
            ? "The customer did not approve in time, so the money went back to them. They can set it aside again."
            : "The customer cancelled this stage. They can set the money aside again."}
        </p>
      )}
    </li>
  );
}
