"use client";

import { use, useEffect, useState } from "react";
import { Check, Copy, Download, MessageCircle, Printer, ShieldCheck, X } from "lucide-react";
import { DeliveryDetail } from "@/components/delivery-status";
import { Button, buttonClass, cx, Logo, ModeBadge } from "@/components/ui";
import { money } from "@/lib/corridors";
import { dateTime, whatsappUrl } from "@/lib/format";
import { sha256Hex } from "@/lib/sha256";
import type { Receipt } from "@/lib/types";

const KIND_LABEL = {
  direct: "Payment",
  drip: "Daily support payment",
  milestone: "Protected payment",
  circle: "Savings circle contribution",
};

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [missing, setMissing] = useState(false);
  const [check, setCheck] = useState<{ computed: string; matches: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/receipt/${id}`, { cache: "no-store" })
      .then(async (res) => (res.ok ? setReceipt((await res.json()) as Receipt) : setMissing(true)))
      .catch(() => setMissing(true));
  }, [id]);

  // While airtime, a token or a transfer is still on its way, look again every few seconds.
  const pending = receipt?.delivery && ["queued", "processing"].includes(receipt.delivery.status);
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => {
      fetch(`/api/receipt/${id}`, { cache: "no-store" })
        .then(async (res) => res.ok && setReceipt((await res.json()) as Receipt))
        .catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [id, pending]);

  if (missing) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <Logo />
        <h1 className="font-display text-2xl font-semibold">Receipt not found</h1>
        <p className="max-w-xs text-sm text-ink/60">Check the link, or ask the sender to share it again.</p>
      </main>
    );
  }
  if (!receipt) {
    return <main className="flex min-h-screen items-center justify-center text-sm text-ink/60">Loading…</main>;
  }

  // In the currencies of the corridor it was paid in. Receipts from before corridors are Europe → Nigeria.
  const m = money(receipt.corridor);
  const url = typeof window === "undefined" ? "" : window.location.href;
  const shareText = `Salda receipt: ${m.s(receipt.amountEur)} (${m.l(receipt.amountNgn)}) to ${receipt.counterparty}. Check it here: ${url}`;

  function verify() {
    // Runs entirely in this browser: nothing is sent to Salda.
    const computed = sha256Hex(receipt!.preimage);
    setCheck({ computed, matches: computed.toLowerCase() === receipt!.paymentHash.toLowerCase() });
  }

  function downloadJson() {
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `salda-receipt-${receipt!.id}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="min-h-screen pb-12">
      <header className="no-print border-b border-sand-200">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <Logo />
          <ModeBadge mode={receipt.mode} />
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-5 px-4 pt-6">
        <article className="overflow-hidden rounded-2xl border border-sand-200 bg-white shadow-card">
          <div className="bg-moss-800 px-6 py-7 text-center text-white">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
              <Check className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm text-white/70">{KIND_LABEL[receipt.kind]} · paid</p>
            <p className="mt-1 font-display text-4xl font-semibold tabular-nums">{m.s(receipt.amountEur)}</p>
            <p className="mt-1 text-sm text-white/70">{m.l(receipt.amountNgn)} at the rate when it was paid</p>
          </div>

          <dl className="divide-y divide-sand-200 px-6 text-sm">
            <Line label="To" value={receipt.counterparty} />
            <Line label="For" value={receipt.title} />
            <Line label="Paid on" value={dateTime(receipt.settledAt)} />
            <Line
              label="Corridor"
              value={`${m.corridor.sender.city} to ${m.corridor.recipient.city} (${m.send.code} to ${m.local.code})`}
            />
            <Line label="Time to arrive" value={`${receipt.latencyMs} ms`} />
            <Line label="Network fee" value={m.fee(receipt.feeEur)} />
            <Line
              label="Network"
              value={receipt.mode === "live" ? "Fiber Network (live node)" : "Simulated, not a real payment"}
            />
            <Line label="Settled in" value={receipt.assetSymbol} />
          </dl>

          {receipt.delivery && (
            <div className="border-t border-sand-200 px-6 py-4">
              <p className="mb-2 text-xs font-medium text-ink/55">What happened next</p>
              <DeliveryDetail delivery={receipt.delivery} />
            </div>
          )}

          <div className="space-y-3 border-t border-sand-200 bg-sand-50 px-6 py-5">
            <Mono label="Payment fingerprint (payment hash)" value={receipt.paymentHash} />
            <Mono label="Proof of payment (preimage)" value={receipt.preimage} />
          </div>
        </article>

        <section className="rounded-2xl border border-sand-200 bg-white p-5 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <ShieldCheck className="h-5 w-5 text-moss-600" /> Check this receipt yourself
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink/65">
            The proof of payment is a secret that is only revealed when a payment completes. Scrambling it with SHA-256
            must give exactly the payment fingerprint. Your browser does the maths, so you do not have to trust Salda.
          </p>

          <Button className="no-print mt-4 w-full" variant={check ? "secondary" : "primary"} onClick={verify}>
            {check ? "Check again" : "Verify"}
          </Button>

          {check && (
            <div
              role="status"
              className={cx(
                "mt-4 animate-rise rounded-xl p-4",
                check.matches ? "bg-moss-50 text-moss-900" : "bg-clay-100 text-clay-600"
              )}
            >
              <p className="flex items-center gap-2 font-semibold">
                {check.matches ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
                {check.matches ? "It matches. This payment completed." : "It does not match. Do not trust this receipt."}
              </p>
              <p className="mt-2 text-xs opacity-70">SHA-256 of the proof, computed just now:</p>
              <p className="mt-1 break-all font-mono text-xs">{check.computed}</p>
            </div>
          )}
          {receipt.mode === "sim" && (
            <p className="mt-3 text-xs text-gold-700">
              This receipt comes from simulated mode. The maths is real, but no money moved.
            </p>
          )}
        </section>

        <div className="no-print flex flex-wrap gap-2">
          <a href={whatsappUrl(shareText)} target="_blank" rel="noreferrer" className={cx(buttonClass("primary"), "flex-1")}>
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
          <button
            className={buttonClass("secondary")}
            onClick={async () => {
              await navigator.clipboard?.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            <Copy className="h-4 w-4" /> {copied ? "Copied" : "Copy link"}
          </button>
          <button className={buttonClass("secondary")} onClick={() => window.print()} title="Print or save as PDF">
            <Printer className="h-4 w-4" /> PDF
          </button>
          <button className={buttonClass("secondary")} onClick={downloadJson} title="Download the raw receipt data">
            <Download className="h-4 w-4" /> Data
          </button>
        </div>
      </main>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="shrink-0 text-ink/55">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function Mono({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-ink/55">{label}</p>
      <p className="mt-1 break-all font-mono text-xs leading-relaxed text-ink/80">{value}</p>
    </div>
  );
}
