"use client";

// The two dialogs of "Connect your wallet": picking a wallet, and putting CKB
// from it into the channel. A bottom sheet on phones, a centred card on wider
// screens. Plain words only; the technical lines sit in a closed disclosure.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Check, ExternalLink, Loader2, Lock, Wallet, X } from "lucide-react";
import { CKB } from "./own-wallet";
import type { ConnectedWallet, WalletOption } from "./connect-wallet";
import type { FundStage } from "./use-own-wallet";
import { Button, cx, inputClass, Pill } from "./ui";

export const shortAddress = (a: string) => (a.length > 18 ? `${a.slice(0, 9)}…${a.slice(-6)}` : a);

export const ckbAmount = (shannons: bigint, digits = 2) =>
  `${(Number(shannons) / Number(CKB)).toLocaleString("en-GB", { maximumFractionDigits: digits })} CKB`;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * The shared dialog frame: portal, backdrop, focus moved in and kept in,
 * Escape and backdrop close (unless `locked`), body scroll locked.
 */
function Sheet({
  open,
  onClose,
  locked = false,
  title,
  description,
  icon,
  focusKey,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** While true (a wallet is signing), Escape and the backdrop do nothing. */
  locked?: boolean;
  /** When this changes (a new view inside the dialog), focus moves to its first control again. */
  focusKey?: string;
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      const el = panel.current;
      if (!el) return;
      if (e.key === "Escape") {
        e.stopPropagation();
        if (!lockedRef.current) closeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null);
      if (!items.length) {
        e.preventDefault();
        el.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (!el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      if (before && document.contains(before)) before.focus();
    };
  }, [open]);

  // Focus the view's first control (or the panel) on open and whenever the view changes.
  useEffect(() => {
    if (!open || !mounted) return;
    const t = window.setTimeout(() => {
      const el = panel.current;
      if (!el) return;
      const first = el.querySelector<HTMLElement>("[data-autofocus]") ?? el.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? el).focus();
    }, 0);
    return () => window.clearTimeout(t);
  }, [open, mounted, focusKey]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div
        aria-hidden
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
        onClick={() => {
          if (!lockedRef.current) closeRef.current();
        }}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cx(
          "relative flex max-h-[92vh] w-full flex-col overflow-hidden bg-white text-ink shadow-lift outline-none ring-1 ring-black/5",
          "rounded-t-[28px] motion-safe:animate-rise sm:max-w-md sm:rounded-3xl"
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-sand-200 sm:hidden" aria-hidden />
        <div className="flex items-start gap-3 px-5 pb-1 pt-4 sm:px-6 sm:pt-6">
          {icon && (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-moss-50 text-moss-700 ring-1 ring-inset ring-moss-100">
              {icon}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-display text-xl font-semibold tracking-tight text-ink">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-0.5 text-sm leading-relaxed text-ink/60">
                {description}
              </p>
            )}
          </div>
          {!locked && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-1.5 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink/50 transition hover:bg-sand-100 hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="min-h-0 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-6">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

/** A wallet's own icon, or a plain wallet glyph when it has none. */
export function WalletIcon({ src, name, className }: { src?: string; name: string; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      className={cx(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sand-50 ring-1 ring-inset ring-sand-200",
        className ?? "h-10 w-10"
      )}
    >
      {src && !broken ? (
        <img src={src} alt="" className="h-[70%] w-[70%] object-contain" onError={() => setBroken(true)} />
      ) : (
        <Wallet className="h-[50%] w-[50%] text-moss-700" aria-label={name} />
      )}
    </span>
  );
}

const chainNote: Record<WalletOption["chain"], string> = {
  CKB: "A CKB wallet",
  EVM: "Uses your Ethereum account to sign",
  BTC: "Uses your Bitcoin account to sign",
};

// ---------- Picking a wallet ----------

export function ConnectWalletModal({
  open,
  onClose,
  options,
  onPick,
  busyId,
  error,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  options: WalletOption[];
  /** Call the wallet straight from this click: JoyID opens its window from it. */
  onPick: (id: string) => void;
  /** The wallet being connected, if any. */
  busyId: string | null;
  error: string | null;
  /** True while installed wallets are still being looked for. */
  loading?: boolean;
}) {
  // JoyID first, then installed wallets, then the ones this browser does not have.
  const rank = (o: WalletOption) => (/joy/i.test(o.id) ? 0 : o.available ? 1 : 2);
  const sorted = [...options].sort((a, b) => rank(a) - rank(b));
  const ready = sorted.filter((o) => o.available);
  const missing = sorted.filter((o) => !o.available);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      icon={<Wallet className="h-5 w-5" />}
      title="Connect your wallet"
      description="Your wallet puts CKB into your channel and gets it back when the channel closes. Payments are still signed in this browser."
    >
      {loading && !options.length ? (
        <p className="flex items-center gap-2 rounded-2xl bg-sand-50 p-4 text-sm text-ink/60">
          <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> Looking for wallets in this browser…
        </p>
      ) : (
        <ul className="space-y-2" aria-label="Wallets">
          {ready.map((o, i) => {
            const busy = busyId === o.id;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  data-autofocus={i === 0 ? "" : undefined}
                  onClick={() => onPick(o.id)}
                  disabled={!!busyId}
                  aria-busy={busy}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition",
                    "focus-visible:border-moss-500 focus-visible:shadow-ring focus-visible:outline-none",
                    busy ? "border-moss-300 bg-moss-50" : "border-sand-200 bg-white hover:border-moss-200 hover:bg-moss-50/50",
                    busyId && !busy && "opacity-50"
                  )}
                >
                  <WalletIcon src={o.icon} name={o.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold text-ink">{o.name}</span>
                      {i === 0 && /joy/i.test(o.id) && <Pill tone="green">Recommended</Pill>}
                    </span>
                    <span className="block truncate text-xs text-ink/55">{o.note ?? chainNote[o.chain]}</span>
                  </span>
                  {busy ? (
                    <Loader2 className="h-4 w-4 shrink-0 text-moss-600 motion-safe:animate-spin" aria-label="Connecting" />
                  ) : null}
                </button>
              </li>
            );
          })}
          {missing.length > 0 && (
            <li className="pt-2">
              <p className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">Not in this browser</p>
              <ul className="space-y-2">
                {missing.map((o) => (
                  <li key={o.id} className="flex items-center gap-3 rounded-2xl border border-dashed border-sand-200 bg-sand-50/60 p-3">
                    <WalletIcon src={o.icon} name={o.name} className="h-10 w-10 opacity-60 grayscale" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink/55">{o.name}</span>
                      <span className="block truncate text-xs text-ink/45">{o.note ?? chainNote[o.chain]}</span>
                    </span>
                    {o.installUrl && (
                      <a
                        href={o.installUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-moss-700 hover:bg-moss-50"
                      >
                        Install <ExternalLink className="h-3 w-3" aria-hidden />
                        <span className="sr-only">{o.name} (opens in a new tab)</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          )}
        </ul>
      )}
      {busyId && (
        <p className="mt-3 text-xs leading-relaxed text-ink/55" role="status">
          Approve the connection in your wallet. If no window opened, allow pop-ups for this site and try again.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-clay-100 p-3 text-sm text-clay-600">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words">{error}</span>
        </p>
      )}
      <p className="mt-4 text-xs leading-relaxed text-ink/50">
        CKB testnet only. Connecting shares your wallet&apos;s address with this page; nothing moves until you sign.
      </p>
    </Sheet>
  );
}

// ---------- Funding the channel from the connected wallet ----------

const PROGRESS: { stage: Exclude<FundStage, null | "review">; label: string; detail: (name: string) => string }[] = [
  { stage: "checking", label: "Checking the transaction", detail: () => "Salda's network proposes it; this browser checks every amount." },
  { stage: "signing", label: "Sign in your wallet", detail: (n) => `${n} asks you to sign once.` },
  { stage: "submitted", label: "Waiting for the CKB chain", detail: () => "About a minute. You can close this; it carries on." },
  { stage: "done", label: "Channel ready", detail: () => "Send money can pay from it now." },
];

const progressIndex = (stage: FundStage): number => {
  if (stage === "chain") return 2;
  return Math.max(0, PROGRESS.findIndex((p) => p.stage === stage));
};

export function FundChannelModal({
  open,
  onClose,
  onBack,
  wallet,
  balance,
  range,
  stage,
  error,
  onConfirm,
  valueHint,
  awaitingApproval = false,
  onApprove,
  onCancelSigning,
}: {
  open: boolean;
  onClose: () => void;
  /** From the error view, back to choosing the amount. */
  onBack?: () => void;
  wallet: ConnectedWallet;
  /** The wallet's plain CKB in shannons; null until read. */
  balance: bigint | null;
  /** Shannons, whole CKB; null when the wallet holds too little. */
  range: { min: bigint; max: bigint } | null;
  stage: FundStage;
  error: string | null;
  onConfirm: (amount: bigint) => void;
  /** Optional money hint for an amount in shannons, e.g. "about €12.40". */
  valueHint?: (shannons: bigint) => string;
  /** Checked and waiting for the click that opens the wallet (its window needs a click to open). */
  awaitingApproval?: boolean;
  /** Called straight from the "Sign with ..." click. */
  onApprove?: () => void;
  /** Stop before the wallet is asked. */
  onCancelSigning?: () => void;
}) {
  const reviewing = stage === null || stage === "review";
  const failed = !!error && !reviewing && stage !== "done";
  // While the sender's click is awaited the dialog stays (it has its own Cancel). While the wallet itself
  // asks, it can be closed: the wallet's answer carries the opening on either way.
  const locked = !failed && stage === "signing" && awaitingApproval;

  const defaultCkb = (r: { min: bigint; max: bigint }) => {
    const pick = 1000n * CKB;
    return (pick < r.min ? r.min : pick > r.max ? r.max : pick) / CKB;
  };
  const [text, setText] = useState("");
  const [sent, setSent] = useState<bigint | null>(null);
  const seeded = useRef(false);
  useEffect(() => {
    // `sent` outlives a close: the dialog can come back mid-opening (the wallet asks to sign) and must show the real amount.
    if (!open) {
      seeded.current = false;
      setText("");
    } else if (reviewing && range && !seeded.current) {
      seeded.current = true;
      setText((sent ?? defaultCkb(range) * CKB) / CKB + "");
    }
  }, [open, reviewing, range]);

  const whole = /^\d{1,12}$/.test(text.trim()) ? BigInt(text.trim()) * CKB : null;
  const tooLow = whole !== null && range !== null && whole < range.min;
  const tooHigh = whole !== null && range !== null && whole > range.max;
  const valid = whole !== null && range !== null && !tooLow && !tooHigh;
  const amount = sent ?? whole ?? 0n;
  const hintId = useId();

  const confirm = (value: bigint) => {
    setSent(value);
    onConfirm(value);
  };

  const at = progressIndex(stage);
  const title = reviewing
    ? "Open your channel"
    : failed
      ? "The channel did not open"
      : stage === "done"
        ? "Channel ready"
        : stage === "signing"
          ? `Confirm in ${wallet.name}`
          : stage === "checking"
            ? "Getting it ready"
            : "Waiting for the CKB chain";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      locked={locked}
      focusKey={reviewing ? "review" : failed ? "error" : stage === "done" ? "done" : awaitingApproval ? "approve" : "progress"}
      icon={
        failed ? (
          <AlertCircle className="h-5 w-5 text-clay-600" />
        ) : stage === "done" ? (
          <Check className="h-5 w-5" />
        ) : (
          <Lock className="h-5 w-5" />
        )
      }
      title={title}
      description={
        reviewing
          ? `Moves test CKB from ${wallet.name} into a payment channel with Salda.`
          : failed
            ? undefined
            : stage === "done"
              ? `${ckbAmount(amount, 0)} from ${wallet.name} is in your channel.`
              : undefined
      }
    >
      {reviewing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && whole !== null) confirm(whole);
          }}
        >
          {range ? (
            <>
              <label className="block">
                <span className="text-sm font-medium text-ink/75">Amount</span>
                <div className="relative mt-1.5">
                  <input
                    data-autofocus
                    inputMode="numeric"
                    autoComplete="off"
                    value={text}
                    onChange={(e) => setText(e.target.value.replace(/[^\d]/g, ""))}
                    aria-invalid={!valid}
                    aria-describedby={hintId}
                    className={cx(inputClass, "pr-28 text-lg font-semibold tabular-nums", !valid && text !== "" && "border-clay-600/50")}
                  />
                  <span className="pointer-events-none absolute right-[4.75rem] top-1/2 -translate-y-1/2 text-sm font-semibold text-ink/45">
                    CKB
                  </span>
                  <button
                    type="button"
                    onClick={() => setText((range.max / CKB).toString())}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg bg-moss-50 px-2.5 py-1.5 text-xs font-semibold text-moss-700 ring-1 ring-inset ring-moss-200 hover:bg-moss-100"
                  >
                    Use max
                  </button>
                </div>
                <span id={hintId} className={cx("mt-1.5 block text-xs leading-relaxed", tooLow || tooHigh ? "text-clay-600" : "text-ink/55")}>
                  {tooLow
                    ? `At least ${ckbAmount(range.min, 0)}.`
                    : tooHigh
                      ? `At most ${ckbAmount(range.max, 0)}; the rest stays in your wallet for fees.`
                      : `Between ${ckbAmount(range.min, 0)} and ${ckbAmount(range.max, 0)}.`}
                  {valid && whole !== null && valueHint ? ` ${valueHint(whole)}.` : ""}
                </span>
              </label>

              <dl className="mt-5 divide-y divide-sand-200 rounded-2xl border border-sand-200 bg-sand-50/60 text-sm">
                <Row label="From">
                  <span className="flex min-w-0 items-center justify-end gap-2">
                    <WalletIcon src={wallet.icon} name={wallet.name} className="h-6 w-6 rounded-lg" />
                    <span className="min-w-0 truncate">
                      <span className="font-semibold text-ink">{wallet.name}</span>{" "}
                      <span className="font-mono text-xs text-ink/50">{shortAddress(wallet.address)}</span>
                    </span>
                  </span>
                </Row>
                {balance !== null && <Row label="In that wallet">{ckbAmount(balance)}</Row>}
                <Row label="To">Your channel with Salda</Row>
                <Row label="Network fee">Less than 1 CKB</Row>
                <Row label="When you close it">The money goes back to {wallet.name}</Row>
              </dl>

              <p className="mt-4 text-xs leading-relaxed text-ink/55">
                {wallet.name} signs once, now. After that every payment is signed in this browser, and only you can
                move this money.
              </p>
            </>
          ) : (
            <p className="rounded-2xl bg-gold-100/60 p-4 text-sm leading-relaxed text-gold-700">
              {balance === null
                ? "Reading what this wallet holds…"
                : `${wallet.name} holds ${ckbAmount(balance)}, not enough to open a channel. Add test CKB to it first.`}
            </p>
          )}

          <details className="mt-4 rounded-2xl bg-sand-50 p-3 text-xs text-ink/60">
            <summary className="cursor-pointer font-semibold text-ink/70">Technical details</summary>
            <p className="mt-2 leading-relaxed">
              One CKB testnet transaction moves the amount from your wallet&apos;s address into a two-party Fiber
              channel with Salda&apos;s LSP node, which adds its own share. Before your wallet sees it, this browser
              checks it against the public CKB chain: only your cells and the LSP&apos;s go in, the channel output is
              the agreed total, and change returns to its owner.
            </p>
            <p className="mt-2 break-all font-mono">{wallet.address}</p>
          </details>

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid}>
              <Lock className="h-4 w-4" aria-hidden />
              Continue to sign
            </Button>
          </div>
        </form>
      ) : failed ? (
        <div>
          <p role="alert" className="flex gap-2 rounded-xl bg-clay-100 p-3 text-sm text-clay-600">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span className="min-w-0 break-words">{error}</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink/60">
            {stage === "checking" || stage === "signing"
              ? `Nothing left ${wallet.name}: it never signed.`
              : "If your wallet signed, the channel may still open. Check this page again in a minute before trying again."}
          </p>
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onClose}>
              Close
            </Button>
            {onBack && (
              <Button type="button" variant="secondary" onClick={onBack}>
                Change amount
              </Button>
            )}
            <Button type="button" data-autofocus onClick={() => sent !== null && confirm(sent)} disabled={sent === null}>
              Try again
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-sand-100"
            role="progressbar"
            aria-label="Opening your channel"
            aria-valuemin={0}
            aria-valuemax={PROGRESS.length}
            aria-valuenow={stage === "done" ? PROGRESS.length : at}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-moss-500 to-moss-600 transition-[width] duration-700 ease-out"
              style={{ width: `${stage === "done" ? 100 : ((at + 0.5) / PROGRESS.length) * 100}%` }}
            />
          </div>
          <ol className="mt-5 space-y-1" aria-live="polite">
            {PROGRESS.map((p, i) => {
              const done = stage === "done" || i < at;
              const current = stage !== "done" && i === at;
              return (
                <li key={p.stage} className={cx("flex gap-3 rounded-2xl p-2.5", current && "bg-gold-100/40")}>
                  <span
                    className={cx(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                      done ? "bg-moss-600 text-white" : current ? "bg-gold-100 ring-1 ring-inset ring-gold-400/40" : "bg-sand-100"
                    )}
                  >
                    {done ? (
                      <Check className="h-3.5 w-3.5" aria-hidden />
                    ) : current ? (
                      <span className="h-2 w-2 rounded-full bg-gold-400 motion-safe:animate-pulse-dot" aria-hidden />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-ink/20" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className={cx("block text-sm font-semibold", done || current ? "text-ink" : "text-ink/45")}>
                      {p.label}
                      {current && <span className="sr-only"> (in progress)</span>}
                    </span>
                    {(current || (p.stage === "done" && stage === "done")) && (
                      <span className="block text-xs leading-relaxed text-ink/55">{p.detail(wallet.name)}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>

          {stage === "signing" && awaitingApproval && (
            <div className="mt-3 rounded-2xl border border-gold-400/30 bg-gold-100/30 p-3.5">
              <p className="text-sm leading-relaxed text-ink/70">
                Checked: {ckbAmount(amount, 0)} from {wallet.name} into your channel, change back to your wallet. Sign
                to send it.
              </p>
              <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                {onCancelSigning && (
                  <Button type="button" variant="ghost" size="sm" onClick={onCancelSigning}>
                    Cancel
                  </Button>
                )}
                <Button type="button" data-autofocus onClick={onApprove}>
                  <Lock className="h-4 w-4" aria-hidden />
                  Sign with {wallet.name}
                </Button>
              </div>
            </div>
          )}
          {stage === "signing" && !awaitingApproval && (
            <p className="mt-3 rounded-2xl border border-sand-200 bg-sand-50/60 p-3 text-xs leading-relaxed text-ink/60" role="status">
              Check that {wallet.name} shows {ckbAmount(amount, 0)} going into the channel. If no window opened, allow
              pop-ups for this site.
            </p>
          )}

          {stage === "done" ? (
            <div className="mt-5 flex flex-col items-center rounded-2xl bg-moss-50 p-5 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-moss-600 text-white motion-safe:animate-pop">
                <Check className="h-6 w-6" aria-hidden />
              </span>
              <p className="mt-3 text-sm leading-relaxed text-moss-800">
                When you close the channel, what is left goes back to {wallet.name}.
              </p>
              <Button className="mt-4 w-full sm:w-auto" data-autofocus onClick={onClose}>
                Done
              </Button>
            </div>
          ) : (
            !locked && (
              <div className="mt-5 flex justify-end">
                <Button type="button" variant="secondary" onClick={onClose}>
                  Close, it carries on
                </Button>
              </div>
            )
          )}
        </div>
      )}
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
      <dt className="shrink-0 text-ink/55">{label}</dt>
      <dd className="min-w-0 text-right text-ink/85">{children}</dd>
    </div>
  );
}
