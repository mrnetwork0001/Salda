"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CheckCircle2,
  Lock,
  Radio,
  ShieldCheck,
  Terminal,
  Users,
  Zap,
} from "lucide-react";
import type { SaldaState } from "@/lib/salda-store";

type Tab = "direct" | "escrow" | "ajo";

export default function SaldaDashboard() {
  const [state, setState] = useState<SaldaState | null>(null);
  const [tab, setTab] = useState<Tab>("direct");
  const [showInspector, setShowInspector] = useState(false);
  const [busy, setBusy] = useState(false);

  // Pillar 1 form
  const [recipient, setRecipient] = useState("IKEDC Prepaid Meter #4512-9012");
  const [category, setCategory] = useState<"Electricity" | "Airtime/Data" | "Family Drip" | "Merchant">("Electricity");
  const [amountEur, setAmountEur] = useState("4");

  // Pillar 2 form
  const [escrowTitle, setEscrowTitle] = useState("Solar Inverter Installation — Ibadan");
  const [escrowVendor, setEscrowVendor] = useState("Adeyemi Solar Tech (Lagos)");
  const [escrowAmount, setEscrowAmount] = useState("85");

  async function loadState() {
    const res = await fetch("/api/salda", { cache: "no-store" });
    setState(await res.json());
  }

  useEffect(() => {
    void loadState();
  }, []);

  async function postAction(payload: Record<string, unknown>) {
    setBusy(true);
    try {
      const res = await fetch("/api/salda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.state) setState(data.state);
    } finally {
      setBusy(false);
    }
  }

  if (!state) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-400">
        Connecting to Salda Fiber Treasury...
      </main>
    );
  }

  const ngnBalance = Math.round(state.channelBalanceEur * state.eurToNgn).toLocaleString();

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top Bar */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Salda</h1>
              <p className="text-xs text-zinc-400">Milan ↔ Lagos • Nervos Fiber Network</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                state.mode === "live"
                  ? "bg-emerald-500/10 text-emerald-400 ring-emerald-500/30"
                  : "bg-amber-500/10 text-amber-300 ring-amber-500/30"
              }`}
            >
              <Radio className="h-3 w-3" />
              {state.mode === "live" ? "LIVE FIBER NODE" : "SIMULATED FIBER"}
            </span>
            <button
              onClick={() => setShowInspector((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              <Terminal className="h-3.5 w-3.5" />
              {showInspector ? "Hide" : "Fiber"} Inspector
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        {/* Balance & Channel Summary */}
        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 md:col-span-2">
            <p className="text-xs uppercase tracking-wider text-zinc-400">
              Active Fiber Channel Liquidity (Milan → Lagos)
            </p>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-4xl font-semibold tracking-tight">
                €{state.channelBalanceEur.toFixed(2)}
              </span>
              <span className="text-sm text-emerald-400">≈ ₦{ngnBalance}</span>
            </div>
            <p className="mt-2 text-xs text-zinc-400">
              Off-chain CKB/UDT channel • ~0.00% transfer fee • &lt;100ms settlement
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5">
            <p className="text-xs uppercase tracking-wider text-zinc-400">Settled to Lagos Node</p>
            <div className="mt-2 text-2xl font-semibold text-zinc-100">
              €{state.remoteBalanceEur.toFixed(2)}
            </div>
            <p className="mt-2 text-xs text-zinc-400">
              1 EUR = ₦{state.eurToNgn.toLocaleString()} (Live corridor rate)
            </p>
          </div>
        </section>

        {/* Pillar Navigation */}
        <nav className="flex gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-1.5">
          {[
            { id: "direct" as Tab, label: "Direct & Micro-Drip", icon: Zap },
            { id: "escrow" as Tab, label: "HTLC Milestone Escrow", icon: ShieldCheck },
            { id: "ajo" as Tab, label: "Ajo / Esusu Circles", icon: Users },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                tab === id
                  ? "bg-emerald-500 text-zinc-950 shadow-sm"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>

        {/* PILLAR 1: Direct & Micro-Drip */}
        {tab === "direct" && (
          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
              <h2 className="text-base font-semibold">Instant Bill or Micro-Support</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Pay €1–€500 directly to Nigerian utilities or family in milliseconds over Fiber.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="text-xs text-zinc-400">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as typeof category)}
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
                  >
                    <option value="Electricity">Electricity (IKEDC / EKEDC)</option>
                    <option value="Airtime/Data">Airtime / Data (MTN / Airtel)</option>
                    <option value="Family Drip">Daily Family Micro-Drip</option>
                    <option value="Merchant">Local Merchant</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-zinc-400">Recipient / Meter / Phone</label>
                  <input
                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-400">Amount (EUR)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={amountEur}
                    onChange={(e) => setAmountEur(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-xs text-emerald-400">
                    Recipient gets ₦{Math.round(Number(amountEur || 0) * state.eurToNgn).toLocaleString()} • Fee: €0.00
                  </p>
                </div>

                <button
                  disabled={busy}
                  onClick={() =>
                    postAction({
                      type: "direct_payment",
                      recipient,
                      category,
                      amountEur: Number(amountEur),
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  {busy ? "Routing over Fiber..." : `Settle €${amountEur} Instantly`}
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
              <h2 className="text-base font-semibold">Recent Fiber Settlements</h2>
              <div className="mt-4 space-y-3">
                {state.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-medium">{p.recipient}</p>
                      <p className="text-xs text-zinc-400">
                        {p.category} • {p.latencyMs}ms • {p.paymentHash.slice(0, 14)}…
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-emerald-400">€{p.amountEur.toFixed(2)}</p>
                      <p className="text-xs text-zinc-500">₦{p.amountNgn.toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* PILLAR 2: HTLC Milestone Escrow */}
        {tab === "escrow" && (
          <section className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
              <h2 className="text-base font-semibold">Create HTLC Milestone Escrow</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Lock funds with a Fiber Hold Invoice. Funds only release when you approve proof of delivery.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="text-xs text-zinc-400">Milestone Description</label>
                  <input
                    value={escrowTitle}
                    onChange={(e) => setEscrowTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400">Vendor / Contractor (Nigeria)</label>
                  <input
                    value={escrowVendor}
                    onChange={(e) => setEscrowVendor(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs text-zinc-400">Escrow Amount (EUR)</label>
                  <input
                    type="number"
                    min="5"
                    value={escrowAmount}
                    onChange={(e) => setEscrowAmount(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm"
                  />
                </div>

                <button
                  disabled={busy}
                  onClick={() =>
                    postAction({
                      type: "create_escrow",
                      title: escrowTitle,
                      vendor: escrowVendor,
                      amountEur: Number(escrowAmount),
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  <Lock className="h-4 w-4" />
                  Lock €{escrowAmount} in Fiber HTLC
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {state.escrows.map((e) => (
                <div
                  key={e.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{e.title}</p>
                      <p className="text-xs text-zinc-400">{e.vendor}</p>
                    </div>
                    <span className="rounded-full bg-zinc-800 px-2.5 py-1 text-xs font-medium text-emerald-300">
                      {e.status}
                    </span>
                  </div>

                  <p className="mt-2 text-lg font-semibold">
                    €{e.amountEur.toFixed(2)}{" "}
                    <span className="text-xs font-normal text-zinc-400">
                      (₦{e.amountNgn.toLocaleString()})
                    </span>
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-zinc-500">
                    HTLC Hash: {e.paymentHash.slice(0, 22)}…
                  </p>
                  {e.proofNote && (
                    <p className="mt-2 rounded-lg bg-zinc-950 px-3 py-2 text-xs text-zinc-300">
                      Proof: {e.proofNote}
                    </p>
                  )}

                  {(e.status === "HELD" || e.status === "PROOF_SUBMITTED") && (
                    <div className="mt-4 flex gap-2">
                      {e.status === "HELD" && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            postAction({ type: "escrow_action", id: e.id, action: "submit_proof" })
                          }
                          className="flex-1 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium hover:bg-zinc-800"
                        >
                          Simulate Vendor Proof
                        </button>
                      )}
                      <button
                        disabled={busy}
                        onClick={() =>
                          postAction({ type: "escrow_action", id: e.id, action: "release" })
                        }
                        className="flex-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                      >
                        Approve &amp; Reveal Preimage
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          postAction({ type: "escrow_action", id: e.id, action: "refund" })
                        }
                        className="rounded-lg border border-red-500/40 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/10"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PILLAR 3: Cross-Border Ajo / Esusu Circles */}
        {tab === "ajo" && (
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">{state.circle.name}</h2>
                <p className="text-xs text-zinc-400">
                  Round {state.circle.round} Recipient:{" "}
                  <span className="text-zinc-200">{state.circle.recipient}</span> • Pot:{" "}
                  <span className="text-emerald-400">
                    €{state.circle.contributionEur * state.circle.members.length}
                  </span>
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400">
                {state.circle.status}
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {state.circle.members.map((m) => (
                <div
                  key={m.name}
                  className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 p-4"
                >
                  <div>
                    <p className="text-sm font-medium">{m.name}</p>
                    <p className="text-xs text-zinc-400">{m.city}</p>
                  </div>
                  {m.paid ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" /> Locked (€{state.circle.contributionEur})
                    </span>
                  ) : (
                    <button
                      disabled={busy}
                      onClick={() => postAction({ type: "ajo_contribute" })}
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                    >
                      Pay €{state.circle.contributionEur} via Fiber
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Judge Fiber RPC Inspector */}
        {showInspector && (
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-5">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
              <Terminal className="h-4 w-4 text-emerald-400" />
              Fiber Network JSON-RPC Trace
            </h3>
            <div className="mt-3 space-y-2 font-mono text-xs">
              {state.rpcLogs.map((l, idx) => (
                <div key={idx} className="flex flex-wrap gap-3 text-zinc-400">
                  <span className="text-zinc-500">{l.ts.slice(11, 19)}</span>
                  <span className="text-emerald-400">{l.method}</span>
                  <span className="text-zinc-300">[{l.node}]</span>
                  <span>{l.summary}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
