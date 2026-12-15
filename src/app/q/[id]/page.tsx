"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Check, Clock, Hourglass, Lock, MessageCircleHeart, Receipt as ReceiptIcon, Undo2, Zap } from "lucide-react";
import { purposePhrase, REQUEST_STATUS, requestIcon } from "@/components/story";
import { Avatar, Button, buttonClass, Countdown, cx, Logo, ModeBadge, Pill, Toast, useServerNow } from "@/components/ui";
import { moneyOf, rateWord } from "@/lib/corridors";
import { dateTime, shortHash } from "@/lib/format";
import type { RequestView } from "@/lib/types";

const KIND_REPLIES = [
  "I'll send it later today",
  "I already sent it another way",
  "Let's talk tonight",
  "Not this month, sorry",
];

/** A family member's payment request, as the person who pays sees it. */
export default function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [view, setView] = useState<RequestView | null>(null);
  const [missing, setMissing] = useState(false);
  const [fromApp, setFromApp] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/request/${id}`, { cache: "no-store" });
      if (res.status === 404) return setMissing(true);
      if (res.ok) setView((await res.json()) as RequestView);
    } catch {
      // Keep the last known state; the next poll retries.
    }
  }, [id]);

  useEffect(() => {
    setFromApp(new URLSearchParams(window.location.search).get("from") === "app");
    void load();
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  if (missing) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <Logo />
        <h1 className="font-display text-2xl font-semibold">This request was not found</h1>
        <p className="max-w-xs text-sm text-ink/60">Check the link, or ask for it to be sent again.</p>
      </main>
    );
  }
  if (!view) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-ink/60">Loading…</main>;
  }

  return (
    <div className="min-h-screen pb-16">
      <header className="border-b border-sand-200 bg-paper/80 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
          <Logo href={fromApp ? "/app" : "/"} />
          <div className="flex items-center gap-2">
            {fromApp && (
              <Link href="/app" className="text-sm font-semibold text-moss-700 hover:underline">
                Back to Salda
              </Link>
            )}
            <ModeBadge mode={view.mode} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-5 px-4 pt-6">
        <RequestScreen view={view} setView={setView} onToast={setToast} fromApp={fromApp} />
      </main>

      {toast && <Toast message={toast.message} tone={toast.tone} />}
    </div>
  );
}

function RequestScreen({
  view,
  setView,
  onToast,
  fromApp,
}: {
  view: RequestView;
  setView: (v: RequestView) => void;
  onToast: (t: { message: string; tone: "ok" | "error" }) => void;
  fromApp: boolean;
}) {
  const now = useServerNow(view.now);
  const r = view.request;
  // The request's corridor: naira and euros for Lagos, rupiah and ringgit for Surabaya.
  const mo = moneyOf(view);
  const [busy, setBusy] = useState<"pay" | "decline" | null>(null);
  const [declining, setDeclining] = useState(false);
  const [reply, setReply] = useState(KIND_REPLIES[0]);
  const Icon = requestIcon(r.purpose);
  const open = r.status === "OPEN" && Date.parse(r.expiresAt) > now;

  async function act(action: "pay" | "decline") {
    setBusy(action);
    try {
      const res = await fetch(`/api/request/${r.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, message: action === "decline" ? reply : undefined }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; view?: RequestView };
      if (data.view) setView(data.view);
      if (!data.ok) onToast({ message: data.error || "Something went wrong", tone: "error" });
      else if (action === "decline") onToast({ message: `Your reply was sent to ${r.from}`, tone: "ok" });
    } catch {
      onToast({ message: "Cannot reach Salda. Check your connection and try again.", tone: "error" });
    } finally {
      setBusy(null);
      setDeclining(false);
    }
  }

  return (
    <>
      {/* The ask itself. */}
      <section className="hero-surface relative overflow-hidden rounded-[28px] text-white shadow-lift">
        <div aria-hidden className="hero-grid absolute inset-0" />
        <div className="relative p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar name={r.from} size="lg" className="ring-white/20" />
              <div>
                <p className="font-semibold">{r.from}</p>
                <p className="text-xs text-white/55">{mo.corridor.recipient.city} · asked {dateTime(r.createdAt)}</p>
              </div>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-inset ring-white/15">
              <Icon className="h-5 w-5 text-moss-200" />
            </span>
          </div>

          <p className="mt-7 text-sm text-white/65">
            {r.from} asks you{purposePhrase(r.purpose) || " for some help"}
          </p>
          <p className="mt-1 font-display text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl">{mo.l(r.amountNgn)}</p>
          <p className="mt-2 text-sm text-white/65">
            about <strong className="font-semibold text-white">{mo.s(r.amountEur)}</strong>
            <span className="text-white/40"> · {mo.rate}, {rateWord(view.rate)}</span>
          </p>

          {r.note && (
            <figure className="mt-6 max-w-sm">
              <blockquote className="relative rounded-2xl rounded-tl-md bg-white px-4 py-3 text-[15px] leading-snug text-ink shadow-soft">
                {r.note}
              </blockquote>
              <figcaption className="mt-1.5 pl-1 text-xs text-white/45">{r.from}</figcaption>
            </figure>
          )}

          {open && (
            <p className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-inset ring-white/15">
              <Hourglass className="h-3.5 w-3.5 text-gold-400" />
              Open for another <Countdown until={r.expiresAt} now={now} />
            </p>
          )}
        </div>
      </section>

      {open ? (
        <section className="rounded-3xl border border-sand-200/80 bg-white p-5 shadow-soft sm:p-6">
          <dl className="divide-y divide-sand-100 text-sm">
            <Row label="You pay" value={<span className="font-display text-xl font-semibold">{mo.s(r.amountEur)}</span>} />
            <Row label={`${r.from} receives`} value={mo.l(r.amountNgn)} />
            <Row
              label="Arrives"
              value={
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-moss-600" /> Built for about a second
                </span>
              }
            />
          </dl>

          {!declining ? (
            <>
              <Button size="lg" className="mt-5 w-full text-lg" disabled={!!busy} onClick={() => act("pay")}>
                {busy === "pay" ? (
                  <>
                    <Spinner /> Paying {r.from}…
                  </>
                ) : (
                  `Pay ${mo.s(r.amountEur)}`
                )}
              </Button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => setDeclining(true)}
                className="mt-2 w-full rounded-xl py-2.5 text-sm font-semibold text-ink/55 transition hover:bg-sand-50 hover:text-ink disabled:opacity-50"
              >
                Not now
              </button>
            </>
          ) : (
            <div className="mt-5 animate-rise rounded-2xl border border-sand-200 bg-sand-50/70 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <MessageCircleHeart className="h-4 w-4 text-clay-600" /> Send {r.from} a kind word instead
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {KIND_REPLIES.map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setReply(k)}
                    aria-pressed={reply === k}
                    className={cx(
                      "rounded-full px-3 py-1.5 text-sm font-medium transition",
                      reply === k ? "bg-ink text-white" : "bg-white text-ink/70 ring-1 ring-inset ring-sand-200 hover:text-ink"
                    )}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value.slice(0, 200))}
                rows={2}
                aria-label="Your reply"
                className="mt-3 w-full resize-none rounded-xl border border-sand-300 bg-white px-3.5 py-2.5 text-ink focus:border-moss-500 focus:shadow-ring focus:outline-none"
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="secondary" disabled={!!busy} onClick={() => setDeclining(false)}>
                  Back
                </Button>
                <Button variant="danger" disabled={!!busy || !reply.trim()} onClick={() => act("decline")}>
                  {busy === "decline" ? "Sending…" : "Decline"}
                </Button>
              </div>
              <p className="mt-3 text-xs text-ink/50">Nothing is paid. {r.from} will see your reply straight away.</p>
            </div>
          )}

          {view.mode === "sim" && (
            <p className="mt-4 rounded-xl bg-gold-100/60 px-3 py-2 text-xs text-gold-700">
              Demo money. This is a simulated payment, not real funds.
            </p>
          )}
        </section>
      ) : (
        <Outcome view={view} now={now} fromApp={fromApp} />
      )}

      <TechnicalDetails view={view} />
    </>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <dt className="text-ink/60">{label}</dt>
      <dd className="font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function Spinner() {
  return <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />;
}

function Outcome({ view, now, fromApp }: { view: RequestView; now: number; fromApp: boolean }) {
  const r = view.request;
  const mo = moneyOf(view);
  const receipt = view.receipt;
  const status = r.status === "OPEN" && Date.parse(r.expiresAt) <= now ? "EXPIRED" : r.status;

  if (status === "PAID") {
    return (
      <section className="animate-rise overflow-hidden rounded-3xl border border-moss-200 bg-white shadow-soft">
        <div className="flex flex-col items-center bg-gradient-to-b from-moss-50 to-white px-6 pb-6 pt-8 text-center">
          <span className="flex h-16 w-16 animate-pop items-center justify-center rounded-full bg-moss-600 text-white shadow-button">
            <Check className="h-8 w-8" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight">Paid</h1>
          <p className="mt-1 max-w-xs text-sm text-ink/65">
            {mo.l(r.amountNgn)} reached {r.from}
            {r.latencyMs ? ` in ${r.latencyMs} ms` : ""}. {r.from}&apos;s page already says so.
          </p>
        </div>
        <dl className="grid grid-cols-3 divide-x divide-sand-100 border-y border-sand-100 text-center">
          <Mini label="You paid" value={mo.s(r.amountEur)} />
          <Mini label="Arrived in" value={r.latencyMs ? `${r.latencyMs} ms` : "–"} />
          <Mini label="Network fee" value={receipt ? mo.fee(receipt.feeEur) : "–"} />
        </dl>
        <div className="grid gap-2 p-5 sm:grid-cols-2">
          {receipt && (
            <Link href={`/r/${receipt.id}`} className={buttonClass("primary", "md")}>
              <ReceiptIcon className="h-4 w-4" /> View receipt
            </Link>
          )}
          <Link href={fromApp ? "/app" : "/app?tab=send"} className={buttonClass("secondary", "md")}>
            {fromApp ? "Back to Salda" : "Open Salda"}
          </Link>
        </div>
      </section>
    );
  }

  const copy = {
    DECLINED: {
      icon: MessageCircleHeart,
      title: "You replied instead of paying",
      body: `Nothing was paid. ${r.from} can ask again any time.`,
    },
    EXPIRED: {
      icon: Clock,
      title: "This request has expired",
      body: `Nothing was paid. Requests stay open for a limited time; ${r.from} can ask again.`,
    },
    WITHDRAWN: {
      icon: Undo2,
      title: `${r.from} withdrew this request`,
      body: "Nothing was paid, and nothing needs doing.",
    },
    OPEN: { icon: Lock, title: "Waiting", body: "" },
  }[status];
  const StatusIcon = copy.icon;

  return (
    <section className="animate-rise rounded-3xl border border-sand-200/80 bg-white p-6 text-center shadow-soft">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sand-100 text-ink/60">
        <StatusIcon className="h-5 w-5" />
      </span>
      <div className="mt-3 flex justify-center">
        <Pill tone={REQUEST_STATUS[status].tone}>{REQUEST_STATUS[status].label}</Pill>
      </div>
      <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight">{copy.title}</h1>
      <p className="mx-auto mt-1 max-w-xs text-sm text-ink/60">{copy.body}</p>
      {status === "DECLINED" && r.declineMessage && (
        <p className="mx-auto mt-4 max-w-xs rounded-2xl rounded-tr-md bg-moss-50 px-4 py-3 text-left text-sm text-moss-900 ring-1 ring-inset ring-moss-100">
          “{r.declineMessage}”
        </p>
      )}
      <Link href={fromApp ? "/app" : "/app?tab=send"} className={cx(buttonClass("secondary", "md"), "mt-5")}>
        {fromApp ? "Back to Salda" : "Open Salda"}
      </Link>
    </section>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2 py-4">
      <dd className="font-semibold tabular-nums">{value}</dd>
      <dt className="mt-0.5 text-xs text-ink/50">{label}</dt>
    </div>
  );
}

/** Fiber details for the curious: kept out of the way of the main screen. */
function TechnicalDetails({ view }: { view: RequestView }) {
  const r = view.request;
  const mo = moneyOf(view);
  return (
    <details className="group rounded-2xl border border-sand-200 bg-white/70 px-4 py-3 text-sm">
      <summary className="cursor-pointer list-none font-medium text-ink/65 marker:hidden">
        <span className="flex items-center justify-between gap-3">
          How this payment works
          <span className="text-xs text-ink/40 group-open:hidden">Show</span>
          <span className="hidden text-xs text-ink/40 group-open:inline">Hide</span>
        </span>
      </summary>
      <div className="mt-3 space-y-3 text-ink/70">
        <p>
          When {r.from} asked, Salda created a Fiber Network invoice for {mo.s(r.amountEur)} on the receiving node in{" "}
          {mo.corridor.recipient.city}. Paying sends that exact invoice from the {mo.corridor.sender.city} node; it settles over a payment channel, so it is built to be final in
          about a second. Declining, withdrawing or expiry cancels the invoice so it can no longer be paid.
        </p>
        <dl className="space-y-2 font-mono text-xs">
          <div>
            <dt className="text-ink/45">Fiber invoice</dt>
            <dd className="break-all text-ink/80">{r.invoice}</dd>
          </div>
          <div>
            <dt className="text-ink/45">Payment hash</dt>
            <dd className="break-all text-ink/80" title={r.paymentHash}>
              {shortHash(r.paymentHash, 18, 12)}
            </dd>
          </div>
          <div>
            <dt className="text-ink/45">Network</dt>
            <dd className="text-ink/80">{view.mode === "live" ? "Live Fiber nodes" : "Simulated Fiber nodes"}</dd>
          </div>
        </dl>
        <Link href="/app?inspector=1" className="inline-block text-xs font-semibold text-moss-700 hover:underline">
          See every call in the Inspector
        </Link>
      </div>
    </details>
  );
}
