"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Link2, Loader2, Lock, RefreshCw, Search, ShieldCheck, Sparkles, Unlink, Wallet, Zap } from "lucide-react";
import type { SenderView } from "@/lib/types";
import { CKB } from "./own-wallet";
import type { TabId } from "./story";
import { Button, Card, cx, Pill, SectionHeading, Stat } from "./ui";
import { useMoney } from "./use-money";
import { useOwnWallet, type OwnWallet } from "./use-own-wallet";
import { ConnectWalletModal, FundChannelModal, shortAddress, WalletIcon } from "./wallet-modal";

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

  // The two dialogs. The funding one follows the hook's stage; it comes back by itself when the wallet must sign.
  const [picking, setPicking] = useState(false);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [fundOpen, setFundOpen] = useState(false);
  useEffect(() => {
    if (w.fundStage === "signing") setFundOpen(true);
  }, [w.fundStage]);

  const openPicker = () => {
    w.clearError();
    setPicking(true);
    setLoadingOptions(true);
    void w
      .loadWalletOptions()
      .catch(() => undefined)
      .finally(() => setLoadingOptions(false));
  };
  const pick = (id: string) => {
    setPickingId(id);
    w.connect(id)
      .then(() => setPicking(false))
      .catch(() => undefined)
      .finally(() => setPickingId(null));
  };
  const openFunding = () => {
    w.reviewFunding();
    setFundOpen(true);
  };
  const closeFunding = () => {
    setFundOpen(false);
    // Ignored while an opening is still running: it carries on, and the dialog comes back if the wallet must sign.
    w.endFunding();
  };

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
  const ext = w.external;
  const extBusy = w.busy === "Opening from your wallet";
  const funded = (w.balance ?? 0n) > 0n || (w.externalBalance ?? 0n) > 0n || !!w.channel;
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
              hint={
                ext && w.externalBalance !== null
                  ? `Plus ${ckbText(w.externalBalance)} in ${ext.name}`
                  : "Test CKB on the CKB testnet"
              }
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
            <Step n={1} done={step1 || !!ext} title="Make your wallet" active={w.phase === "none" && !ext}>
              {step1 ? (
                <AddressLine address={w.address ?? ""} />
              ) : ext ? (
                <p>
                  Using {ext.name} for your CKB. The channel&apos;s own keys are made in this browser when you open it.
                </p>
              ) : (
                <>
                  <p>A new key, made in this browser and kept here. Nothing is sent to Salda.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button onClick={() => void w.create().catch(() => undefined)} disabled={!!w.busy}>
                      {w.busy === "Making your wallet" ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                      Make my wallet
                    </Button>
                    <Button variant="secondary" onClick={openPicker} disabled={!!w.busy}>
                      <Link2 className="h-4 w-4" />
                      Use a wallet I have
                    </Button>
                  </div>
                </>
              )}
            </Step>

            <Step n={2} done={funded} title="Add test CKB" active={(step1 || !!ext) && !funded}>
              {w.channel ? (
                <p>{w.funder ? `Funded from ${w.funder.name}.` : w.balance !== null ? `${ckbText(w.balance)} arrived.` : "Funded."}</p>
              ) : (
                <>
                  <p>
                    The channel is funded from a wallet: this browser&apos;s, or one you already have.
                    {w.cfg?.station.enabled
                      ? ` Salda can send either one ${w.cfg.station.dropCkb.toLocaleString("en-GB")} test CKB to start, or use the CKB testnet faucet.`
                      : " Get free test CKB from the CKB testnet faucet."}
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Path title="This browser's wallet">
                      {!step1 ? (
                        <p className="text-xs text-ink/55">Make your wallet first (step 1).</p>
                      ) : (
                        <>
                          <p className="text-xs text-ink/55">
                            {w.balance === null ? "Reading…" : (w.balance ?? 0n) > 0n ? `${ckbText(w.balance)} arrived.` : "Empty for now."}
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {w.cfg?.station.enabled && (
                              <Button size="sm" onClick={() => void w.getStarter().catch(() => undefined)} disabled={!!w.busy || !!w.starterTx}>
                                {w.busy === "Asking for test CKB" && <Loader2 className="h-4 w-4 animate-spin" />}
                                {w.starterTx ? "On its way…" : "Send me test CKB"}
                              </Button>
                            )}
                            <FaucetLink />
                          </div>
                          {w.starterTx && <ExplorerLine tx={w.starterTx} />}
                        </>
                      )}
                    </Path>
                    <Path title="Your own wallet">
                      {!ext ? (
                        <>
                          <p className="text-xs text-ink/55">JoyID with a passkey, MetaMask and other wallets.</p>
                          <Button size="sm" className="mt-2.5" onClick={openPicker} disabled={!!w.busy}>
                            <Link2 className="h-4 w-4" />
                            Connect wallet
                          </Button>
                        </>
                      ) : (
                        <>
                          <WalletChip w={w} />
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {w.cfg?.station.enabled && (
                              <Button
                                size="sm"
                                onClick={() => void w.getStarterForExternal().catch(() => undefined)}
                                disabled={!!w.busy || !!w.externalStarterTx}
                              >
                                {w.busy === "Sending test CKB to your wallet" && <Loader2 className="h-4 w-4 animate-spin" />}
                                {w.externalStarterTx ? "On its way…" : "Send test CKB to this wallet"}
                              </Button>
                            )}
                            <FaucetLink />
                          </div>
                          {w.externalStarterTx && <ExplorerLine tx={w.externalStarterTx} />}
                        </>
                      )}
                    </Path>
                  </div>
                </>
              )}
            </Step>

            <Step n={3} done={ready} title="Open your channel" active={(step1 || !!ext) && funded && !ready}>
              {ready ? (
                <p>
                  Open{w.funder ? `, funded from ${w.funder.name}` : ""}. Send money can now pay from your own wallet.
                  {w.funder && ` When it closes, the money goes back to ${w.funder.name}.`}
                </p>
              ) : opening ? (
                <p className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> Opening{w.funder ? ` from ${w.funder.name}` : ""}: waiting
                  for the CKB chain to confirm it. You can leave this page; it carries on when you come back.
                </p>
              ) : (
                <>
                  <p>
                    Puts test CKB into a payment channel with Salda&apos;s network. You can close it and take the money
                    back at any time.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Path title="This browser's wallet">
                      <p className="text-xs text-ink/55">
                        {amount !== null && amount > 0n ? `Puts in ${ckbText(amount)}, signed here.` : "Needs test CKB in this browser's wallet."}
                      </p>
                      <Button size="sm" className="mt-2.5" onClick={() => void w.open().catch(() => undefined)} disabled={!canOpen || !!w.busy}>
                        {w.busy === "Opening your channel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                        Open my channel
                      </Button>
                    </Path>
                    <Path title="Your own wallet">
                      {!ext ? (
                        <>
                          <p className="text-xs text-ink/55">Your wallet signs once to fund it.</p>
                          <Button size="sm" className="mt-2.5" onClick={openPicker} disabled={!!w.busy}>
                            <Link2 className="h-4 w-4" />
                            Connect wallet
                          </Button>
                        </>
                      ) : (
                        <>
                          <p className="text-xs text-ink/55">
                            {w.externalRange
                              ? `Up to ${ckbText(w.externalRange.max)} from ${ext.name}; you choose how much.`
                              : w.externalBalance === null
                                ? `Reading ${ext.name}…`
                                : `Add test CKB to ${ext.name} first (at least ${ckbText(BigInt(w.cfg?.wallet.minFunding ?? "0"))} plus fees).`}
                          </p>
                          <Button
                            size="sm"
                            className="mt-2.5"
                            onClick={openFunding}
                            disabled={!w.externalRange || (!!w.busy && !extBusy)}
                          >
                            {extBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                            {extBusy ? "Opening…" : `Open my channel from ${ext.name}`}
                          </Button>
                        </>
                      )}
                    </Path>
                  </div>
                </>
              )}
            </Step>
          </ol>
          {w.error && !picking && !fundOpen && (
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
            <li>
              A wallet you connect, such as JoyID or MetaMask, only funds the channel: it signs once to put the CKB in and
              gets the money back when the channel closes.
            </li>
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
                <dt className="font-sans font-semibold">Funded from</dt>
                <dd>{w.funder ? `${w.funder.name} · ${w.funder.address}` : w.channel ? `this browser · ${w.address ?? "—"}` : "—"}</dd>
              </div>
              {ext && (
                <div>
                  <dt className="font-sans font-semibold">Connected wallet</dt>
                  <dd>
                    {ext.name} · {ext.address}
                    <br />
                    lock {ext.lock.code_hash} ({ext.lock.hash_type}) · {ext.cellDeps.length} cell deps
                  </dd>
                </div>
              )}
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

      <ConnectWalletModal
        open={picking}
        onClose={() => setPicking(false)}
        options={w.walletOptions}
        onPick={pick}
        busyId={pickingId}
        error={picking ? w.error : null}
        loading={loadingOptions}
      />
      {ext && (
        <FundChannelModal
          open={fundOpen && w.fundStage !== null}
          onClose={closeFunding}
          onBack={() => w.reviewFunding()}
          wallet={ext}
          balance={w.externalBalance}
          range={w.externalRange}
          stage={w.fundStage}
          error={w.error}
          onConfirm={(amt) => void w.openFromExternal(amt).catch(() => undefined)}
          awaitingApproval={w.awaitingApproval}
          onApprove={w.approveSigning}
          onCancelSigning={w.cancelSigning}
          valueHint={(shannons) => `About ${m.s(eurOf(shannons))}`}
        />
      )}
    </div>
  );
}

/** One of the two ways to do a step, side by side. */
function Path({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-sand-200 bg-white/80 p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-moss-600">{title}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

/**
 * The connected wallet: who it is, the test CKB it holds (read from the public
 * CKB testnet), and ways to copy its address, see it on the explorer, check the
 * balance again, or disconnect.
 */
function WalletChip({ w }: { w: OwnWallet }) {
  const ext = w.external;
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  if (!ext) return null;
  const bal = w.externalBalance;
  const whole = bal === null ? null : Number(bal) / Number(CKB);
  const link = "inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-moss-700 hover:bg-moss-50 disabled:opacity-50";
  return (
    <div className="overflow-hidden rounded-xl bg-sand-50 ring-1 ring-inset ring-sand-200">
      <div className="flex items-center gap-2.5 p-2">
        <WalletIcon src={ext.icon} name={ext.name} className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{ext.name}</p>
          <p className="truncate font-mono text-xs text-ink/55" title={ext.address}>
            {shortAddress(ext.address)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void w.disconnect().catch(() => undefined)}
          disabled={!!w.busy}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-ink/60 hover:bg-white hover:text-clay-600 disabled:opacity-50"
        >
          <Unlink className="h-3.5 w-3.5" />
          Disconnect
        </button>
      </div>
      <div className="border-t border-sand-200 bg-white/70 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink/45">Holds</p>
          <Pill tone="gold">CKB testnet</Pill>
        </div>
        <p className="mt-1 flex items-baseline gap-1.5" aria-live="polite">
          {whole === null ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-ink/50">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Reading the chain…
            </span>
          ) : (
            <>
              <span className="font-display text-2xl font-semibold tabular-nums text-ink">
                {whole.toLocaleString("en-GB", { maximumFractionDigits: 2 })}
              </span>
              <span className="text-sm font-semibold text-ink/55">test CKB</span>
            </>
          )}
        </p>
        <p className="mt-0.5 text-xs text-ink/50">Plain CKB this page can put in a channel. Testnet CKB has no market value.</p>
        <div className="-ml-1.5 mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5">
          <button
            type="button"
            className={link}
            onClick={() => {
              void navigator.clipboard.writeText(ext.address).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy address"}
          </button>
          <a
            className={link}
            href={`https://testnet.explorer.nervos.org/address/${ext.address}`}
            target="_blank"
            rel="noreferrer"
          >
            <Search className="h-3.5 w-3.5" />
            See on CKB explorer
          </a>
          <button
            type="button"
            className={link}
            disabled={checking}
            onClick={() => {
              setChecking(true);
              void w.refresh().catch(() => undefined).finally(() => setChecking(false));
            }}
          >
            <RefreshCw className={cx("h-3.5 w-3.5", checking && "animate-spin")} />
            {checking ? "Checking…" : "Check again"}
          </button>
        </div>
      </div>
    </div>
  );
}

function FaucetLink() {
  return (
    <a
      href="https://faucet.nervos.org"
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-[36px] items-center rounded-lg border border-sand-300 bg-white px-3 text-sm font-semibold text-ink shadow-sm hover:bg-sand-50"
    >
      Open the faucet
    </a>
  );
}

function ExplorerLine({ tx }: { tx: string }) {
  return (
    <p className="mt-2 text-xs text-ink/50">
      Usually confirmed within a minute.{" "}
      <a className="underline" href={`https://testnet.explorer.nervos.org/transaction/${tx}`} target="_blank" rel="noreferrer">
        See it on the explorer
      </a>
    </p>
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
