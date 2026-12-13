"use client";

import Link from "next/link";
import { ChevronRight, Droplets, ShieldCheck, Users, Zap } from "lucide-react";
import { dateTime, eur, ngn } from "@/lib/format";
import type { Receipt, SenderView } from "@/lib/types";
import { Card } from "./ui";

const ICONS = { direct: Zap, drip: Droplets, milestone: ShieldCheck, circle: Users };

function Row({ receipt, label }: { receipt: Receipt; label?: string }) {
  const Icon = ICONS[receipt.kind];
  return (
    <Link href={`/r/${receipt.id}`} className="flex items-center gap-3 py-3 hover:bg-sand-50">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-moss-50 text-moss-700">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{label ?? receipt.title}</p>
        <p className="truncate text-xs text-ink/55">
          {receipt.counterparty} · {dateTime(receipt.settledAt)} · {receipt.latencyMs} ms
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums">{eur(receipt.amountEur)}</p>
        <p className="text-xs tabular-nums text-ink/50">{ngn(receipt.amountNgn)}</p>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-ink/30" />
    </Link>
  );
}

export function ActivityPanel({ state }: { state: SenderView }) {
  // Daily-support payments are grouped under their stream so 30 rows do not bury everything else.
  const groups: { key: string; receipts: Receipt[] }[] = [];
  for (const r of state.receipts) {
    const key = r.dripId ?? r.id;
    const group = groups.find((g) => g.key === key);
    if (group) group.receipts.push(r);
    else groups.push({ key, receipts: [r] });
  }

  return (
    <Card>
      <h2 className="font-display text-xl font-semibold">Activity</h2>
      <p className="mt-1 text-sm text-ink/60">Every payment has a receipt anyone can check.</p>

      {groups.length === 0 ? (
        <p className="mt-6 rounded-xl bg-sand-50 p-6 text-center text-sm text-ink/55">
          No payments yet. Send something from the Send tab and it will show up here.
        </p>
      ) : (
        <div className="mt-3 divide-y divide-sand-200">
          {groups.map(({ key, receipts }) =>
            receipts.length === 1 ? (
              <Row key={key} receipt={receipts[0]} />
            ) : (
              <details key={key} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 py-3 hover:bg-sand-50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-moss-50 text-moss-700">
                    <Droplets className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">Daily support · {receipts.length} payments</p>
                    <p className="truncate text-xs text-ink/55">{receipts[0].counterparty} · tap to see each day</p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">
                    {eur(receipts.reduce((sum, r) => sum + r.amountEur, 0))}
                  </p>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink/30 transition group-open:rotate-90" />
                </summary>
                <div className="ml-6 divide-y divide-sand-100 border-l border-sand-200 pl-4">
                  {receipts.map((r) => (
                    <Row key={r.id} receipt={r} />
                  ))}
                </div>
              </details>
            )
          )}
        </div>
      )}
    </Card>
  );
}
