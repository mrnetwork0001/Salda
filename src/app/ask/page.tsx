"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, CheckCheck, Copy, Hourglass, MessageCircle, MessageCircleHeart, Plus, Receipt as ReceiptIcon, Undo2 } from "lucide-react";
import { purposePhrase, REQUEST_PURPOSES, REQUEST_STATUS, requestIcon, requestShareText } from "@/components/story";
import { Avatar, Button, buttonClass, Countdown, cx, inputClass, Logo, ModeBadge, Pill, Toast, useServerNow } from "@/components/ui";
import { deviceHeaders } from "@/components/device-key";
import { MoneyProvider, useMoney } from "@/components/use-money";
import { corridorIdOf, isCorridorId, money, rateSourceLine, type CorridorId, type RateSource } from "@/lib/corridors";
import { clock, dateTime, whatsappUrl } from "@/lib/format";
import type { Mode, PublicPaymentRequest, RequestView } from "@/lib/types";

type Config = { mode: Mode; corridor: CorridorId; eurNgn: number; rate?: RateSource };
const STORE_KEY = "salda.asks";

interface Saved {
  id: string;
  token: string;
}

function loadSaved(): Saved[] {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY) || "[]") as Saved[];
    return Array.isArray(list) ? list.filter((s) => s && typeof s.id === "string") : [];
  } catch {
    return [];
  }
}

function saveSaved(list: Saved[]) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    /* storage unavailable */
  }
}

type Toasty = { message: string; tone: "ok" | "error" } | null;

/**
 * The page a family member at home opens to ask for money. No login: she says what it is for and how much, sends
 * the link on WhatsApp, and watches it turn to "Paid".
 */
export default function AskPage() {
  const [config, setConfig] = useState<Config | null>(null);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toasty>(null);
  const [prefill, setPrefill] = useState<PublicPaymentRequest | null>(null);

  useEffect(() => {
    // ?corridor=my-id asks in rupiah from Surabaya; without it, the corridor the app is showing.
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("corridor");
    const query = new URLSearchParams();
    if (isCorridorId(wanted)) query.set("corridor", wanted);
    if (params.get("to")) query.set("to", params.get("to")!);
    fetch(`/api/request${query.size ? `?${query}` : ""}`, { cache: "no-store", headers: deviceHeaders() })
      .then((res) => res.json())
      .then((c) => setConfig({ ...(c as Config), corridor: corridorIdOf((c as Config).corridor) }))
      .catch(() => setConfig({ mode: "sim", corridor: corridorIdOf(wanted), eurNgn: money(wanted).localPerEur }));
    setSaved(loadSaved());
    const r = new URLSearchParams(window.location.search).get("r");
    if (r) setCurrentId(r);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  function show(id: string | null) {
    setCurrentId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("r", id);
    else url.searchParams.delete("r");
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function created(view: RequestView, token: string) {
    const next = [{ id: view.request.id, token }, ...saved.filter((s) => s.id !== view.request.id)];
    setSaved(next);
    saveSaved(next);
    setPrefill(null);
    show(view.request.id);
  }

  const token = saved.find((s) => s.id === currentId)?.token;
  const mo = money(config?.corridor, config?.eurNgn);

  return (
    <MoneyProvider value={mo}>
      <div className="min-h-screen pb-16">
        <header className="border-b border-sand-200 bg-paper/80 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Logo />
            {config && <ModeBadge mode={config.mode} />}
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-10">
          {!config ? (
            <p className="py-20 text-center text-sm text-ink/60">Loading…</p>
          ) : currentId ? (
            <StatusScreen
              key={currentId}
              id={currentId}
              token={token}
              onNew={() => show(null)}
              onAskAgain={(r) => {
                setPrefill(r);
                show(null);
              }}
              onToast={setToast}
            />
          ) : (
            <AskForm key={prefill?.id ?? "new"} config={config} prefill={prefill} onCreated={created} onToast={setToast} />
          )}

          {config && saved.length > 0 && (
            <MyRequests saved={saved} currentId={currentId} onOpen={(id) => show(id)} />
          )}

          {config && (
            <p className="mx-auto mt-8 max-w-xl text-center text-xs leading-relaxed text-ink/45">
              {mo.local.name.charAt(0).toUpperCase() + mo.local.name.slice(1)} amounts use {config.rate?.live ? "the live rate" : "an indicative rate"} of {mo.rate} ({rateSourceLine(config.rate)}).{" "}
              {config.mode === "sim"
                ? "This is a demonstration on simulated payments: no real money moves."
                : `This demo runs on a test network, so no real ${mo.local.name} is paid out. On mainnet, cash-out to a bank account goes through a licensed payout partner.`}
            </p>
          )}
        </main>

        {toast && <Toast message={toast.message} tone={toast.tone} />}
      </div>
    </MoneyProvider>
  );
}

// ---------- Step 1: ask ----------

function AskForm({
  config,
  prefill,
  onCreated,
  onToast,
}: {
  config: Config;
  prefill: PublicPaymentRequest | null;
  onCreated: (view: RequestView, token: string) => void;
  onToast: (t: Toasty) => void;
}) {
  // Asked in the recipient's currency (naira or rupiah); the child pays in theirs (euros or ringgit).
  const mo = useMoney();
  const { corridor } = mo;
  const WHO = corridor.people.askers;
  const [from, setFrom] = useState(prefill?.from ?? WHO[0]);
  const [purpose, setPurpose] = useState(prefill?.purpose ?? "Electricity");
  const [amount, setAmount] = useState(String(prefill?.amountNgn ?? corridor.request.defaultLocal));
  const [note, setNote] = useState(prefill?.note ?? "");
  const [busy, setBusy] = useState(false);

  const localPerSend = config.eurNgn / corridor.sender.perEur;
  const amountNgn = Math.round(Number(amount.replace(/[^\d]/g, "")) || 0);
  const amountEur = mo.fromSend(Math.round((amountNgn / localPerSend) * 100) / 100);
  const minNgn = corridor.request.minLocal;
  const maxNgn = Math.floor(corridor.send.max * localPerSend);
  const valid = amountNgn >= minNgn && amountNgn <= maxNgn;
  const who = from.trim() || WHO[0];

  async function submit() {
    setBusy(true);
    try {
      // ?ttl=60 on the page URL makes a short-lived request, to show expiry in a demo.
      const ttl = Number(new URLSearchParams(window.location.search).get("ttl")) || undefined;
      const to = new URLSearchParams(window.location.search).get("to") || undefined;
      const res = await fetch("/api/request", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...deviceHeaders() },
        body: JSON.stringify({ from: who, purpose, note, amountNgn, ttlSec: ttl, corridor: config.corridor, to }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; view?: RequestView; manageToken?: string };
      if (!data.ok || !data.view || !data.manageToken) {
        onToast({ message: data.error || "Could not create the request", tone: "error" });
        return;
      }
      onCreated(data.view, data.manageToken);
    } catch {
      onToast({ message: "Cannot reach Salda. Check your connection and try again.", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  const PurposeIcon = requestIcon(purpose);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-10">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-600">Ask for money</p>
        <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          What do you need, {who}?
        </h1>
        <p className="mt-2 max-w-md text-[15px] leading-relaxed text-ink/60">
          Say what it is for and how much. You get a link to send on WhatsApp, and your child pays it in one tap.
        </p>

        <div className="mt-7 space-y-6 rounded-3xl border border-sand-200/80 bg-white p-5 shadow-soft sm:p-6">
          <div>
            <span className="text-sm font-medium text-ink/75">Who is asking?</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {WHO.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setFrom(w)}
                  aria-pressed={from === w}
                  className={cx(
                    "inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-sm font-semibold transition",
                    from === w ? "bg-ink text-white" : "bg-sand-50 text-ink/70 ring-1 ring-inset ring-sand-200 hover:text-ink"
                  )}
                >
                  <Avatar name={w} size="sm" className="h-7 w-7 ring-0" />
                  {w}
                </button>
              ))}
              <input
                value={WHO.includes(from) ? "" : from}
                onChange={(e) => setFrom(e.target.value.slice(0, 40))}
                placeholder="Someone else"
                aria-label="Your name"
                className="h-9 w-36 rounded-full border border-sand-300 bg-white px-3.5 text-sm placeholder:text-ink/35 focus:border-moss-500 focus:shadow-ring focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="text-sm font-medium text-ink/75">What is it for?</span>
            <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-2.5">
              {REQUEST_PURPOSES.map((p) => {
                const Icon = p.icon;
                const on = purpose === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPurpose(p.id)}
                    aria-pressed={on}
                    className={cx(
                      "flex flex-col items-center gap-2 rounded-2xl border px-2 py-3.5 text-center transition sm:flex-row sm:px-3.5 sm:text-left",
                      on ? "border-moss-500 bg-moss-50/70 shadow-ring" : "border-sand-200 bg-white hover:border-sand-300 hover:bg-sand-50"
                    )}
                  >
                    <span
                      className={cx(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition",
                        on ? "bg-moss-600 text-white" : "bg-sand-100 text-ink/60"
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <span className={cx("text-[13px] font-semibold leading-tight sm:text-sm", on ? "text-moss-800" : "text-ink")}>
                      {p.id}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-sand-200 bg-sand-50/60">
            <div className="p-5">
              <label htmlFor="ask-amount" className="text-xs font-semibold uppercase tracking-[0.12em] text-ink/45">
                How much?
              </label>
              <span className="mt-2 flex items-baseline gap-1">
                <span className="font-display text-3xl font-semibold text-ink/35">{mo.local.symbol}</span>
                <input
                  id="ask-amount"
                  inputMode="numeric"
                  value={amountNgn ? amountNgn.toLocaleString(mo.local.locale) : amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
                  aria-label={`Amount in ${mo.local.name}`}
                  className="w-full min-w-0 bg-transparent font-display text-5xl font-semibold tabular-nums tracking-tight text-ink outline-none"
                />
              </span>
              <span className="mt-3 flex flex-wrap gap-1.5">
                {corridor.request.quickLocal.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setAmount(String(q))}
                    className={cx(
                      "rounded-full px-3 py-1 text-sm font-semibold transition",
                      amountNgn === q ? "bg-ink text-white" : "bg-white text-ink/65 ring-1 ring-inset ring-sand-200 hover:text-ink"
                    )}
                  >
                    {mo.l(q)}
                  </button>
                ))}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-sand-200 bg-white/70 px-5 py-3.5">
              <span className="text-sm text-ink/60">Your child pays about</span>
              <span className="font-display text-2xl font-semibold tabular-nums text-moss-700">{mo.s(valid ? amountEur : 0)}</span>
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-ink/75">
              Add a note <span className="font-normal text-ink/40">(optional)</span>
            </span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 160))}
              placeholder={purpose === "Electricity" ? "e.g. The meter ran out this morning" : "e.g. Due on Friday"}
              className={cx(inputClass, "mt-1.5")}
            />
          </label>

          <div>
            <Button size="lg" className="w-full" disabled={!valid || busy} onClick={submit}>
              {busy ? "Creating your request…" : `Ask for ${mo.l(valid ? amountNgn : 0)}`}
            </Button>
            {!valid && (
              <p className="mt-2 text-xs text-clay-600">
                Ask for between {mo.l(minNgn)} and {mo.l(maxNgn)}.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* What the child will see, so the asker knows exactly what goes out. */}
      <aside className="lg:sticky lg:top-8">
        <p className="mb-3 text-center text-xs font-semibold uppercase tracking-[0.14em] text-ink/40 lg:text-left">
          What your child will see
        </p>
        <PhonePreview who={who} purpose={purpose} amountNgn={valid ? amountNgn : 0} amountEur={valid ? amountEur : 0} note={note} Icon={PurposeIcon} />
      </aside>
    </div>
  );
}

function PhonePreview({
  who,
  purpose,
  amountNgn,
  amountEur,
  note,
  Icon,
}: {
  who: string;
  purpose: string;
  amountNgn: number;
  amountEur: number;
  note: string;
  Icon: ReturnType<typeof requestIcon>;
}) {
  const mo = useMoney();
  return (
    <div className="mx-auto max-w-[360px] rounded-[36px] border border-sand-300 bg-[#ECE5DA] p-3 shadow-lift">
      <div className="flex items-center gap-2.5 rounded-t-[26px] bg-moss-800 px-4 py-3 text-white">
        <Avatar name={who} size="sm" className="ring-0" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{who}</p>
          <p className="text-[11px] text-white/60">online</p>
        </div>
      </div>
      <div className="space-y-2 rounded-b-[26px] bg-[#EFE7DC] px-3 pb-4 pt-4">
        <div className="max-w-[88%] rounded-2xl rounded-tl-md bg-white p-2 shadow-sm">
          <div className="hero-surface relative overflow-hidden rounded-xl p-3.5 text-white">
            <div aria-hidden className="hero-grid absolute inset-0" />
            <div className="relative">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-white/60">
                <Icon className="h-3.5 w-3.5 text-moss-200" /> Salda · payment request
              </p>
              <p className="mt-2 font-display text-3xl font-semibold tabular-nums">{mo.l(amountNgn)}</p>
              <p className="text-xs text-white/65">
                about {mo.s(amountEur)}
                {purposePhrase(purpose)}
              </p>
            </div>
          </div>
          <p className="px-1.5 pt-2 text-[13px] leading-snug text-ink/85">
            {who} is asking for {mo.l(amountNgn)}
            {purposePhrase(purpose)}
            {note.trim() ? `: ${note.trim()}` : ""}. Pay it in one tap.
          </p>
          <p className="px-1.5 pt-1 text-[12px] text-sky-700 underline decoration-sky-700/30">salda.app/q/…</p>
          <p className="px-1.5 pt-1 text-right text-[10px] text-ink/40">now</p>
        </div>
        <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-tr-md bg-[#D9FDD3] px-3 py-2 text-[13px] text-ink/85 shadow-sm">
          Done, {who}. Paid just now.
          <span className="ml-2 inline-flex items-center gap-0.5 align-bottom text-[10px] text-sky-600">
            <CheckCheck className="h-3 w-3" />
          </span>
        </div>
      </div>
    </div>
  );
}

// ---------- Step 2: share and watch ----------

function StatusScreen({
  id,
  token,
  onNew,
  onAskAgain,
  onToast,
}: {
  id: string;
  token?: string;
  onNew: () => void;
  onAskAgain: (r: PublicPaymentRequest) => void;
  onToast: (t: Toasty) => void;
}) {
  const [view, setView] = useState<RequestView | null>(null);
  const [missing, setMissing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/request/${id}`, { cache: "no-store" });
      if (res.status === 404) return setMissing(true);
      if (res.ok) setView((await res.json()) as RequestView);
    } catch {
      // The next poll retries.
    }
  }, [id]);

  useEffect(() => {
    void load();
    const timer = setInterval(load, 1500);
    return () => clearInterval(timer);
  }, [load]);

  if (missing) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">This request was not found</h1>
        <Button className="mt-5" onClick={onNew}>
          Make a new request
        </Button>
      </div>
    );
  }
  if (!view) return <p className="py-20 text-center text-sm text-ink/60">Loading…</p>;
  return (
    <StatusBody
      view={view}
      token={token}
      copied={copied}
      setCopied={setCopied}
      withdrawing={withdrawing}
      onWithdraw={async () => {
        setWithdrawing(true);
        try {
          const res = await fetch(`/api/request/${id}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "withdraw", token }),
          });
          const data = (await res.json()) as { ok: boolean; error?: string; view?: RequestView };
          if (data.view) setView(data.view);
          onToast(data.ok ? { message: "Request withdrawn", tone: "ok" } : { message: data.error || "Could not withdraw", tone: "error" });
        } catch {
          onToast({ message: "Cannot reach Salda. Check your connection and try again.", tone: "error" });
        } finally {
          setWithdrawing(false);
        }
      }}
      onNew={onNew}
      onAskAgain={onAskAgain}
    />
  );
}

function StatusBody({
  view,
  token,
  copied,
  setCopied,
  withdrawing,
  onWithdraw,
  onNew,
  onAskAgain,
}: {
  view: RequestView;
  token?: string;
  copied: boolean;
  setCopied: (v: boolean) => void;
  withdrawing: boolean;
  onWithdraw: () => void;
  onNew: () => void;
  onAskAgain: (r: PublicPaymentRequest) => void;
}) {
  const now = useServerNow(view.now);
  const r = view.request;
  const status = r.status === "OPEN" && Date.parse(r.expiresAt) <= now ? "EXPIRED" : r.status;
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/q/${r.id}`;
  // The request's own corridor, whichever one this page was opened for.
  const mo = money(r.corridor, view.eurNgn);
  const shareText = requestShareText(r, url, view.eurNgn);
  const Icon = requestIcon(r.purpose);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <section className="hero-surface relative overflow-hidden rounded-[28px] text-white shadow-lift">
        <div aria-hidden className="hero-grid absolute inset-0" />
        <div className="relative p-6 sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-white/70">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-inset ring-white/15">
                <Icon className="h-[18px] w-[18px] text-moss-200" />
              </span>
              {r.purpose === "Other" ? "Your request" : r.purpose}
            </p>
            <StatusBadge status={status} />
          </div>

          <p className="mt-6 font-display text-5xl font-semibold tabular-nums tracking-tight sm:text-6xl">{mo.l(r.amountNgn)}</p>
          <p className="mt-2 text-sm text-white/65">
            about {mo.s(r.amountEur)} · asked by {r.from} at {clock(r.createdAt)}
          </p>
          {r.note && <p className="mt-3 text-sm italic text-white/75">“{r.note}”</p>}

          {status === "PAID" && (
            <div className="mt-6 flex animate-rise flex-wrap items-center gap-3 rounded-2xl bg-white p-4 text-ink shadow-soft">
              <span className="flex h-11 w-11 shrink-0 animate-pop items-center justify-center rounded-full bg-moss-600 text-white shadow-button">
                <Check className="h-5 w-5" />
              </span>
              <div className="min-w-[10rem] flex-1">
                <p className="font-semibold text-moss-900">Paid. The money is yours</p>
                <p className="text-xs text-ink/55">
                  Arrived{r.latencyMs ? ` in ${r.latencyMs} ms` : ""}
                  {r.closedAt ? ` at ${clock(r.closedAt)}` : ""}
                </p>
              </div>
              {r.receiptId && (
                <Link href={`/r/${r.receiptId}`} className={cx(buttonClass("secondary", "sm"), "w-full shrink-0 sm:w-auto")}>
                  <ReceiptIcon className="h-4 w-4" /> Receipt
                </Link>
              )}
            </div>
          )}
          {status === "OPEN" && (
            <p className="mt-6 flex items-center gap-2 text-sm text-white/75">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-moss-300 opacity-60" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-moss-300" />
              </span>
              This page changes to Paid the moment it is paid.
            </p>
          )}
        </div>
      </section>

      {status === "OPEN" && (
        <section className="rounded-3xl border border-sand-200/80 bg-white p-5 shadow-soft sm:p-6">
          <h2 className="font-display text-xl font-semibold tracking-tight">Send it to your child</h2>
          <p className="mt-1 text-sm text-ink/60">They open the link and pay in one tap. No app or account needed for you.</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <a
              href={whatsappUrl(shareText)}
              target="_blank"
              rel="noreferrer"
              className={cx(buttonClass("primary", "lg"), "!bg-none bg-[#1FA855] hover:bg-[#1A9149]")}
            >
              <MessageCircle className="h-5 w-5" /> Send on WhatsApp
            </a>
            <Button variant="secondary" size="lg" onClick={copy}>
              {copied ? <Check className="h-5 w-5 text-moss-600" /> : <Copy className="h-5 w-5" />}
              {copied ? "Link copied" : "Copy link"}
            </Button>
          </div>
          <p className="mt-3 truncate rounded-xl bg-sand-50 px-3 py-2 font-mono text-xs text-ink/55 ring-1 ring-inset ring-sand-200">{url}</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sand-100 pt-4 text-sm">
            <span className="inline-flex items-center gap-1.5 text-ink/60">
              <Hourglass className="h-4 w-4 text-gold-400" /> Open for <Countdown until={r.expiresAt} now={now} />
            </span>
            {token && (
              <button
                type="button"
                disabled={withdrawing}
                onClick={onWithdraw}
                className="inline-flex items-center gap-1.5 font-semibold text-ink/55 transition hover:text-clay-600 disabled:opacity-50"
              >
                <Undo2 className="h-4 w-4" /> {withdrawing ? "Withdrawing…" : "Withdraw request"}
              </button>
            )}
          </div>
        </section>
      )}

      {status === "DECLINED" && (
        <section className="animate-rise rounded-3xl border border-sand-200/80 bg-white p-5 shadow-soft sm:p-6">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink/70">
            <MessageCircleHeart className="h-4 w-4 text-clay-600" /> Not this time. Your child replied:
          </p>
          <p className="mt-3 rounded-2xl rounded-tl-md bg-moss-50 px-4 py-3 text-[15px] text-moss-900 ring-1 ring-inset ring-moss-100">
            {r.declineMessage ? `“${r.declineMessage}”` : "No message"}
          </p>
          <p className="mt-3 text-xs text-ink/50">Nothing was paid. You can ask again whenever you need to.</p>
        </section>
      )}

      {(status === "EXPIRED" || status === "WITHDRAWN") && (
        <section className="animate-rise rounded-3xl border border-sand-200/80 bg-white p-5 text-sm text-ink/65 shadow-soft sm:p-6">
          {status === "EXPIRED"
            ? "This request was not paid in time, so it has closed. Nothing was paid. Ask again and send the new link."
            : "You withdrew this request. Nothing was paid."}
        </section>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {status !== "OPEN" && status !== "PAID" && (
          <Button size="lg" onClick={() => onAskAgain(r)}>
            Ask again
          </Button>
        )}
        <Button
          size="lg"
          variant="secondary"
          className={status === "OPEN" || status === "PAID" ? "sm:col-span-2" : undefined}
          onClick={onNew}
        >
          <Plus className="h-5 w-5" /> Ask for something else
        </Button>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: keyof typeof REQUEST_STATUS }) {
  const dark = {
    OPEN: "bg-gold-400/15 text-gold-100 ring-gold-400/30",
    PAID: "bg-moss-300/20 text-moss-100 ring-moss-300/40",
    DECLINED: "bg-clay-100/10 text-clay-100 ring-clay-100/25",
    EXPIRED: "bg-white/10 text-white/70 ring-white/15",
    WITHDRAWN: "bg-white/10 text-white/70 ring-white/15",
  }[status];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset", dark)}>
      {status === "OPEN" && <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-gold-400" />}
      {status === "PAID" && <Check className="h-3.5 w-3.5" />}
      {REQUEST_STATUS[status].label}
    </span>
  );
}

// ---------- History ----------

function MyRequests({ saved, currentId, onOpen }: { saved: Saved[]; currentId: string | null; onOpen: (id: string) => void }) {
  const [views, setViews] = useState<Record<string, PublicPaymentRequest>>({});
  const ids = saved.map((s) => s.id).join(",");

  useEffect(() => {
    let stopped = false;
    async function load() {
      const list = await Promise.all(
        ids.split(",").filter(Boolean).map(async (id) => {
          try {
            const res = await fetch(`/api/request/${id}`, { cache: "no-store" });
            return res.ok ? ((await res.json()) as RequestView).request : null;
          } catch {
            return null;
          }
        })
      );
      if (!stopped) setViews(Object.fromEntries(list.filter(Boolean).map((r) => [r!.id, r!])));
    }
    void load();
    const timer = setInterval(load, 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [ids]);

  const rows = saved.map((s) => views[s.id]).filter((r): r is PublicPaymentRequest => !!r && r.id !== currentId);
  if (rows.length === 0) return null;

  return (
    <section className="mx-auto mt-10 max-w-xl">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Your earlier requests</h2>
      <ul className="mt-3 divide-y divide-sand-100 overflow-hidden rounded-2xl border border-sand-200 bg-white">
        {rows.map((r) => {
          const Icon = requestIcon(r.purpose);
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onOpen(r.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-sand-50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sand-100 text-ink/60">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {money(r.corridor).l(r.amountNgn)}
                    {purposePhrase(r.purpose)}
                  </span>
                  <span className="block text-xs text-ink/50">{dateTime(r.createdAt)}</span>
                </span>
                <Pill tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</Pill>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
