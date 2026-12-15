"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Loader2, Lock, ShieldCheck, Sparkles, Wallet, Zap } from "lucide-react";
import type { SenderView } from "@/lib/types";
import { CKB } from "./own-wallet";
import type { TabId } from "./story";
import { Button, Card, cx, Pill, SectionHeading, Stat } from "./ui";
import { useMoney } from "./use-money";
import { useOwnWallet } from "./use-own-wallet";

const ckbText = (shannons: bigint) =>
  `${(Number(shannons) / Number(CKB)).toLocaleString("en-GB", { maximumFractionDigits: 2 })} CKB`;

/**
 * Your own wallet: money in a channel whose keys never leave this browser.
 * Three steps: make the wallet, add test CKB, open the channel. Then Send money
 * can pay from it, signed here.
 */
export function OwnWalletPanel({ onNavigate }: { state: SenderView; onNavigate: (tab: TabId) => void }) {
  const w = useOwnWallet();
  const m = useMoney();
  const eurOf = (shannons: bigint) => Number(shannons) / Number(CKB) / (w.cfg?.unitsPerEur || 1);

  if (w.phase === "loading") {
    return (
      <Card>
        <p className="flex items-center gap-2 text-sm text-ink/60">
          <Loader2 className="h-4 w-4 animate-spin" /> Opening your wallet…
        </p>
      </Card>
    );
  }

  if (w.phase === "off") {
    return (
      <Card>
        <SectionHeading
          icon={KeyRound}
          eyebrow="Your own wallet"
          title="Not available on this Salda"
          description={
            <>
              {w.reason ?? "This Salda has no LSP running."} Everything else works as usual: payments go over Salda&apos;s
              own channel.
            </>
          }
        />
      </Card>
    );
  }

  if (w.phase === "retry") {
    return (
      <Card>
        <SectionHeading
          icon={KeyRound}
          eyebrow="Your own wallet"
          title="Your wallet did not open"
          description={
            <>
              Your keys are safe in this browser; the network did not answer in time. {w.error && <span className="text-ink/45">({w.error})</span>}
            </>
          }
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => void w.retry().catch(() => undefined)} disabled={!!w.busy}>
            {w.busy === "Opening your wallet" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            Try again
          </Button>
          {w.canStartOver && (
            <Button variant="secondary" onClick={() => void w.startOver().catch(() => undefined)} disabled={!!w.busy}>
              {w.busy === "Starting over" && <Loader2 className="h-4 w-4 animate-spin" />}
              Start the channel again
            </Button>
          )}
        </div>
        {w.canStartOver && (
          <p className="mt-3 text-xs leading-relaxed text-ink/50">
            Your last channel opening was lost before any money went into it: your {ckbText(w.balance ?? 0n)} are
            still in your wallet. Starting again keeps your wallet and its CKB.
          </p>
        )}
      </Card>
    );
  }

  const step1 = w.phase === "ready";
  const funded = (w.balance ?? 0n) > 0n || !!w.channel;
  const opening = !!w.channel && !w.channel.ready;
  const ready = !!w.channel?.ready;
  const amount = w.balance !== null && w.cfg ? ((w.balance - 70n * CKB) / CKB) * CKB : null;
  const canOpen = step1 && !w.channel && amount !== null && w.cfg && amount >= BigInt(w.cfg.wallet.minFunding);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-moss-700 via-moss-800 to-ink p-6 text-white shadow-soft sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold-400/20 blur-3xl" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-200">Your own wallet</p>
          <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight">Money only you can move</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
            Everywhere else, Salda sends for you. Here you hold the keys: they are made in this browser and never leave
            it. Every payment from this wallet is signed on this device, so neither Salda nor anyone in between can move
            your money.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <Stat
              tone="dark"
              icon={Wallet}
              label="Ready to send"
              value={ready ? m.s(eurOf(w.spendable)) : "—"}
              hint={ready ? ckbText(w.spendable) : opening ? "Channel opening" : "Open your channel first"}
            />
            <Stat
              tone="dark"
              icon={Sparkles}
              label="In your wallet, not yet in the channel"
              value={w.balance === null ? "—" : ckbText(w.balance)}
              hint="Test CKB on the CKB testnet"
            />
            <Stat
              tone="dark"
              icon={ShieldCheck}
              label="Who can sign"
              value="Only this browser"
              hint="Salda never sees your keys"
            />
          </div>
        </section>

        <Card>
          <SectionHeading eyebrow="Set up once" title="Three steps" description="About two minutes, most of it waiting for the chain." />
          <ol className="mt-5 space-y-3">
            <Step n={1} done={step1} title="Make your wallet" active={w.phase === "none"}>
              {step1 ? (
                <AddressLine address={w.address ?? ""} />
              ) : (
                <>
                  <p>A new key, made in this browser and kept here. Nothing is sent to Salda.</p>
                  <Button className="mt-3" onClick={() => void w.create().catch(() => undefined)} disabled={!!w.busy}>
                    {w.busy === "Making your wallet" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                    Make my wallet
                  </Button>
                </>
              )}
            </Step>

            <Step n={2} done={funded} title="Add test CKB" active={step1 && !funded}>
              {funded ? (
                <p>{w.balance !== null ? `${ckbText(w.balance)} arrived.` : "Funded."}</p>
              ) : (
                <>
                  <p>
                    The channel is funded from your wallet.
                    {w.cfg?.station.enabled
                      ? ` Salda can send you ${w.cfg.station.dropCkb.toLocaleString("en-GB")} test CKB to start, or use the CKB testnet faucet.`
                      : " Get free test CKB from the CKB testnet faucet."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {w.cfg?.station.enabled && (
                      <Button onClick={() => void w.getStarter().catch(() => undefined)} disabled={!step1 || !!w.busy || !!w.starterTx}>
                        {w.busy === "Asking for test CKB" && <Loader2 className="h-4 w-4 animate-spin" />}
                        {w.starterTx ? "On its way…" : "Send me test CKB"}
                      </Button>
                    )}
                    <a
                      href="https://faucet.nervos.org"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[46px] items-center rounded-xl border border-sand-300 bg-white px-4 text-[15px] font-semibold text-ink shadow-sm hover:bg-sand-50"
                    >
                      Open the faucet
                    </a>
                  </div>
                  {w.starterTx && (
                    <p className="mt-2 text-xs text-ink/50">
                      Usually confirmed within a minute.{" "}
                      <a className="underline" href={`https://testnet.explorer.nervos.org/transaction/${w.starterTx}`} target="_blank" rel="noreferrer">
                        See it on the explorer
                      </a>
                    </p>
                  )}
                </>
              )}
            </Step>

            <Step n={3} done={ready} title="Open your channel" active={step1 && funded && !ready}>
              {ready ? (
                <p>Open. Send money can now pay from your own wallet.</p>
              ) : opening ? (
                <p className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Opening: waiting for the CKB chain to confirm it. You can
                  leave this page; it carries on when you come back.
                </p>
              ) : (
                <>
                  <p>
                    Puts {amount !== null && amount > 0n ? ckbText(amount) : "your test CKB"} into a payment channel with
                    Salda&apos;s network. You sign it here; you can close it and take the money back at any time.
                  </p>
                  <Button className="mt-3" onClick={() => void w.open().catch(() => undefined)} disabled={!canOpen || !!w.busy}>
                    {w.busy === "Opening your channel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                    Open my channel
                  </Button>
                </>
              )}
            </Step>
          </ol>
          {w.error && (
            <p role="alert" className="mt-4 rounded-xl bg-clay-100 p-3 text-sm text-clay-600">
              {w.error}
            </p>
          )}
          {ready && (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-moss-50 p-4">
              <Zap className="h-5 w-5 text-moss-700" />
              <p className="min-w-0 flex-1 text-sm text-moss-800">Choose &ldquo;Your own wallet&rdquo; under Pay from when you send.</p>
              <Button size="sm" onClick={() => onNavigate("send")}>
                Send money
              </Button>
            </div>
          )}
        </Card>

        {w.payments.length > 0 && (
          <Card>
            <SectionHeading eyebrow="From this wallet" title="Payments you signed" />
            <ul className="mt-4 divide-y divide-sand-200">
              {w.payments.slice(0, 8).map((p) => (
                <li key={p.operationId} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0 truncate font-mono text-xs text-ink/55">{p.paymentHash ?? p.operationId}</span>
                  <span className="shrink-0 tabular-nums">{m.s(eurOf(p.amount))}</span>
                  <Pill tone={p.status === "Success" ? "green" : p.status === "Failed" ? "neutral" : "gold"}>
                    {p.status === "Success" ? "Paid" : p.status === "Failed" ? "Returned to you" : "In progress"}
                  </Pill>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <aside className="space-y-6">
        <Card>
          <SectionHeading as="h3" eyebrow="How it works" title="Your keys, Salda's network" />
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink/65">
            <li>Your channel connects to Salda&apos;s LSP, a Fiber node that forwards your payments to Nigeria or Indonesia.</li>
            <li>The LSP and Salda only pass messages along. Each change to your channel needs your signature, made here.</li>
            <li>The CKB chain is checked directly from this browser, not through Salda.</li>
          </ul>
          <details className="mt-4 rounded-2xl bg-sand-50 p-3 text-xs text-ink/60">
            <summary className="cursor-pointer font-semibold text-ink/70">Technical details</summary>
            <dl className="mt-3 space-y-2 break-all font-mono">
              <div>
                <dt className="font-sans font-semibold">LSP node</dt>
                <dd>{w.cfg ? `${w.cfg.nodeName} · ${w.cfg.nodePublicKey}` : "—"}</dd>
              </div>
              <div>
                <dt className="font-sans font-semibold">Channel</dt>
                <dd>{w.channel?.channelId ?? "not open"}</dd>
              </div>
              <div>
                <dt className="font-sans font-semibold">Channel state</dt>
                <dd>{w.channel?.state ?? "—"}</dd>
              </div>
              <div>
                <dt className="font-sans font-semibold">Stack</dt>
                <dd className="font-sans">fnn v0.11 hosted LSP · fiber-lsp-sdk (WASM signer) · MuSig2 channel updates</dd>
              </div>
            </dl>
          </details>
        </Card>
      </aside>
    </div>
  );
}

function Step({
  n,
  done,
  active,
  title,
  children,
}: {
  n: number;
  done: boolean;
  active: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li
      className={cx(
        "flex gap-4 rounded-2xl border p-4",
        done ? "border-moss-200 bg-moss-50/50" : active ? "border-gold-400/40 bg-gold-100/30" : "border-sand-200 bg-white"
      )}
    >
      <span
        className={cx(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
          done ? "bg-moss-600 text-white" : "bg-sand-100 text-ink/60"
        )}
      >
        {done ? <Check className="h-4 w-4" /> : n}
      </span>
      <div className="min-w-0 flex-1 text-sm leading-relaxed text-ink/65">
        <p className="font-semibold text-ink">{title}</p>
        <div className="mt-1">{children}</div>
      </div>
    </li>
  );
}

function AddressLine({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-2 py-1 text-xs text-ink/70 ring-1 ring-sand-200">{address}</code>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard.writeText(address).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-moss-700 hover:bg-moss-50"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
