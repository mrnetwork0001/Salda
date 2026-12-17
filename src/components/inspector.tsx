"use client";

import { useState } from "react";
import { ChevronDown, ExternalLink, RotateCcw, X } from "lucide-react";
import { moneyOf } from "@/lib/corridors";
import { clock, shortHash } from "@/lib/format";
import type { ActionTrace, AssetInfo, BalanceSnapshot, RpcLogEntry, SenderView } from "@/lib/types";
import { Button, cx, ModeBadge } from "./ui";
import type { Salda } from "./use-salda";

/**
 * The technical view, for judges and developers. Everything the plain screens
 * hide lives here: nodes, channels, raw JSON-RPC and balance changes.
 */
type Fmt = (eur: number, digits?: number) => string;

export function Inspector({ salda, state, onClose }: { salda: Salda; state: SenderView; onClose: () => void }) {
  // Amounts in the sender's currency of the corridor being shown (Salda's internal unit is the euro).
  const { s: send } = moneyOf(state);
  const nodeLabel = (key: string) => state.nodes.find((n) => n.key === key)?.label ?? key;
  const actions = state.inspector?.actions ?? [];
  const rpcLog = state.inspector?.rpcLog ?? [];
  const sim = state.mode === "sim";

  return (
    <div className="no-print fixed inset-0 z-40 flex justify-end">
      <button aria-label="Close inspector" className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <aside data-tour="inspector" className="relative flex h-full w-full max-w-xl flex-col bg-moss-900 text-white shadow-lift">
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold">Fiber Inspector</h2>
            <p className="text-xs text-white/55">The Fiber calls behind each action, as the nodes answered them.</p>
          </div>
          <div className="flex items-center gap-2">
            <ModeBadge mode={state.mode} />
            <button aria-label="Close" onClick={onClose} className="rounded-lg p-2 hover:bg-white/10">
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <div
            className={cx(
              "rounded-xl p-4 text-sm leading-relaxed",
              sim ? "bg-gold-400/15 text-gold-100" : "bg-moss-500/20 text-moss-100"
            )}
          >
            {sim ? (
              <>
                <strong>Simulated mode.</strong> Requests below go to an in-process simulator that answers the same
                JSON-RPC methods as a Fiber node (<code>fnn</code>). No real node, channel or coin is involved. Set{" "}
                <code>SALDA_FIBER_MODE=live</code> to send the same calls to real nodes.
              </>
            ) : (
              <>
                <strong>Live mode.</strong> Every request below was sent over HTTP to a real Fiber node and the response
                is shown as received.
              </>
            )}
            <span className="mt-2 block text-xs opacity-80">{state.asset.pegNote}</span>
          </div>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/50">Network</h3>
            {/* One column, in payment order, so the route reads the same at any width. */}
            <ol className="mt-2" aria-label="Payment route">
              {state.nodes.filter((n) => n.key !== "chinedu" && n.key !== "lsp").map((n, i) => (
                <li key={n.key}>
                  {i > 0 && <span aria-hidden className="ml-[19px] block h-3 w-px bg-white/25" />}
                  <div className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2">
                    <span
                      className={cx(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                        n.reachable ? "bg-moss-300/20 text-moss-100" : "bg-clay-600/30 text-clay-100"
                      )}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {n.label} <span className="font-normal text-white/50">· {n.role}</span>
                      </p>
                    </div>
                    <p className="shrink-0 font-mono text-[10px] text-white/40">
                      {n.reachable ? `${shortHash(n.pubkey ?? "", 8, 4)} · ${n.version}` : "unreachable"}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            {state.nodes
              .filter((n) => n.key === "chinedu" || n.key === "lsp")
              .map((n) => (
                <div key={n.key} className="mt-2 rounded-lg border border-dashed border-white/20 px-3 py-2">
                  <p className="truncate text-sm font-semibold">
                    {n.label} <span className="font-normal text-white/50">· {n.role}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-white/50">
                    {n.key === "lsp"
                      ? "A hosted LSP (fnn v0.11). Senders with their own wallet hold a channel to it; it forwards their payments to the hub, and every update to their channel is signed in their browser."
                      : "Reached through the hub. Protected-job money is held here, so the builder’s node is what refuses a wrong key. In this demo Salda runs it on the builder’s behalf; a real builder would run their own or use an LSP."}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-white/40">
                    {n.reachable ? `${shortHash(n.pubkey ?? "", 8, 4)} · ${n.version}` : "unreachable"}
                  </p>
                </div>
              ))}
            {state.nodeError && <p className="mt-2 text-xs text-clay-100">{state.nodeError}</p>}

            <div className="mt-3 space-y-2">
              {state.channels.map((c) => (
                <div key={c.from + c.channelId} className="rounded-lg bg-white/5 px-3 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-white/70">channel {shortHash(c.channelId, 10, 6)}</span>
                    <span className="text-white/50">{c.state}</span>
                  </div>
                  <p className="mt-1 text-white/60">
                    Seen from {nodeLabel(c.from)}: local {send(c.localEur)} · remote {send(c.remoteEur)}
                  </p>
                  {c.explorerUrl ? (
                    <a
                      href={c.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-moss-200 underline"
                    >
                      Funding transaction on CKB Explorer <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <p className="mt-1 text-white/40">
                      {sim
                        ? "Simulated channel: there is no on-chain funding transaction to link to."
                        : "The node did not report a funding outpoint for this channel."}
                    </p>
                  )}
                </div>
              ))}
              {state.channels.length === 0 && (
                <p className="text-xs text-white/50">No ready channels carrying {state.asset.symbol} were found.</p>
              )}
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white/50">Actions and RPC calls</h3>
            {actions.length === 0 && (
              <p className="mt-2 text-sm text-white/50">Nothing yet. Make a payment and it will appear here.</p>
            )}
            <div className="mt-2 space-y-2">
              {actions.map((a) => (
                <ActionRow key={a.id} action={a} calls={rpcLog.filter((l) => l.actionId === a.id)} asset={state.asset} send={send} />
              ))}
            </div>
          </section>

          {sim && (
            <section className="border-t border-white/10 pt-4">
              <Button
                variant="secondary"
                size="sm"
                disabled={!!salda.busy}
                onClick={() => {
                  if (window.confirm("Clear all simulated payments, jobs and circle rounds?")) {
                    void salda.act({ type: "reset" }, "Resetting");
                  }
                }}
              >
                <RotateCcw className="h-4 w-4" /> Reset the demo
              </Button>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

function toEur(hex: string, asset: AssetInfo): number {
  return Number(BigInt(hex)) / (asset.unitsPerEur * 10 ** asset.decimals);
}

function BalanceDelta({
  before,
  after,
  asset,
  send,
}: {
  before: BalanceSnapshot;
  after: BalanceSnapshot;
  asset: AssetInfo;
  send: Fmt;
}) {
  const rows = [
    { label: "Sender can spend", key: "available" as const },
    { label: "Sender locked", key: "locked" as const },
    { label: "Recipient holds", key: "receiverLocal" as const },
  ];
  return (
    <table className="w-full text-left text-[11px]">
      <thead className="text-white/40">
        <tr>
          <th className="py-1 font-normal">From list_channels</th>
          <th className="py-1 font-normal">Before</th>
          <th className="py-1 font-normal">After</th>
          <th className="py-1 text-right font-normal">Change</th>
        </tr>
      </thead>
      <tbody className="font-mono tabular-nums">
        {rows.map(({ label, key }) => {
          const b = toEur(before[key], asset);
          const a = toEur(after[key], asset);
          const d = a - b;
          return (
            <tr key={key} className="border-t border-white/5">
              <td className="py-1 font-sans text-white/60">{label}</td>
              <td className="py-1">{send(b, 3)}</td>
              <td className="py-1">{send(a, 3)}</td>
              <td className={cx("py-1 text-right", d > 0 ? "text-moss-200" : d < 0 ? "text-gold-400" : "text-white/40")}>
                {d === 0 ? "0" : `${d > 0 ? "+" : "−"}${send(Math.abs(d), 3)}`}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ActionRow({ action, calls, asset, send }: { action: ActionTrace; calls: RpcLogEntry[]; asset: AssetInfo; send: Fmt }) {
  const [open, setOpen] = useState(false);
  // Stored newest first; show in the order the calls were made.
  const ordered = [...calls].reverse();

  return (
    <div className="rounded-xl bg-white/5">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <span
          className={cx(
            "h-2 w-2 shrink-0 rounded-full",
            action.ok === false ? "bg-clay-600" : action.ok ? "bg-moss-300" : "bg-gold-400"
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{action.title}</span>
          <span className="block text-[11px] text-white/45">
            {clock(action.ts)} · {calls.length} RPC calls
            {action.error ? ` · ${action.error}` : ""}
          </span>
        </span>
        <ChevronDown className={cx("h-4 w-4 shrink-0 text-white/40 transition", open && "rotate-180")} />
      </button>

      {open && (
        <div className="space-y-3 border-t border-white/10 px-3 py-3">
          {action.before && action.after && (
            <BalanceDelta before={action.before} after={action.after} asset={asset} send={send} />
          )}
          {ordered.map((call) => (
            <RpcCall key={call.id} call={call} />
          ))}
        </div>
      )}
    </div>
  );
}

function RpcCall({ call }: { call: RpcLogEntry }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg bg-black/25">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs">
        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-white/60">{call.node}</span>
        <span className={cx("font-mono font-semibold", call.error ? "text-clay-100" : "text-moss-200")}>{call.method}</span>
        {call.note && <span className="truncate text-white/40">{call.note}</span>}
        <span className="ml-auto shrink-0 font-mono text-white/40">{call.ms} ms</span>
      </button>
      {open && (
        <div className="space-y-2 border-t border-white/5 px-3 py-2">
          <Json label="Request" value={call.request} />
          {call.error ? <Json label="Error" value={call.error} /> : <Json label="Response" value={call.response} />}
        </div>
      )}
    </div>
  );
}

function Json({ label, value }: { label: string; value: unknown }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-white/40">{label}</p>
      <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-white/80">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}
