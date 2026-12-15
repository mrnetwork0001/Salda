"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Droplets, Gauge, List, Receipt as ReceiptIcon, Zap } from "lucide-react";
import { money, moneyOf } from "@/lib/corridors";
import { dateTime } from "@/lib/format";
import type { Delivery, Receipt, SenderView } from "@/lib/types";
import { DeliveryPill } from "./delivery-status";
import { GOALS, goalOf, type GoalId, type TabId } from "./story";
import { Card, cx, EmptyState, Stat } from "./ui";

function Row({ receipt, label, delivery }: { receipt: Receipt; label?: string; delivery?: Delivery }) {
  // Each receipt in the currencies of the corridor it was paid in.
  const { s: send, l: local } = money(receipt.corridor);
  const goal = goalOf(receipt.kind);
  const Icon = receipt.kind === "drip" ? Droplets : goal.icon;
  return (
    <Link href={`/r/${receipt.id}`} title="Open receipt" className="flex items-center gap-3.5 rounded-2xl px-3 py-3 transition hover:bg-sand-50">
      <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", goal.swatch.bg, goal.swatch.fg)}>
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{label ?? receipt.title}</p>
        <p className="truncate text-xs text-ink/50">
          {receipt.counterparty} · {dateTime(receipt.settledAt)} · arrived in {receipt.latencyMs} ms
        </p>
        {delivery && (
          <span className="mt-1 block">
            <DeliveryPill delivery={delivery} />
          </span>
        )}
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums">{send(receipt.amountEur)}</p>
        <p className="text-xs tabular-nums text-ink/45">{local(receipt.amountNgn)}</p>
      </div>
    </Link>
  );
}

const FILTERS: { id: "all" | GoalId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "everyday", label: GOALS.everyday.title },
  { id: "project", label: GOALS.project.title },
  { id: "circle", label: GOALS.circle.title },
];

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

export function ActivityPanel({ state, onNavigate }: { state: SenderView; onNavigate: (tab: TabId) => void }) {
  const [filter, setFilter] = useState<"all" | GoalId>("all");
  const { s: send, fee, corridor } = moneyOf(state);
  const deliveryFor = (id: string) => state.deliveries?.find((d) => d.receiptId === id);
  const receipts = state.receipts.filter((r) => filter === "all" || goalOf(r.kind).id === filter);

  // Daily-support payments are grouped under their stream so 30 rows do not bury everything else.
  const groups: { key: string; day: string; receipts: Receipt[] }[] = [];
  for (const r of receipts) {
    const key = r.dripId ?? r.id;
    const group = groups.find((g) => g.key === key);
    if (group) group.receipts.push(r);
    else groups.push({ key, day: dayLabel(r.settledAt), receipts: [r] });
  }
  const days = [...new Set(groups.map((g) => g.day))];

  const total = state.receipts.reduce((s, r) => s + r.amountEur, 0);
  const fees = state.receipts.reduce((s, r) => s + r.feeEur, 0);
  const avg = state.receipts.length
    ? Math.round(state.receipts.reduce((s, r) => s + r.latencyMs, 0) / state.receipts.length)
    : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={ReceiptIcon} label="Sent home" value={send(total)} hint={`${state.receipts.length} payments`} />
        <Stat icon={Zap} label="Average arrival" value={avg ? `${avg} ms` : "–"} hint={`${corridor.sender.city} to ${corridor.recipient.city}`} />
        <Stat icon={Gauge} label="Network fees" value={fee(fees)} hint="All payments together" />
        <Stat icon={List} label="Receipts" value={String(state.receipts.length)} hint="Each one checkable" />
      </div>

      <Card tour="receipts">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight">Every payment</h2>
            <p className="mt-1 text-sm text-ink/55">Open any one to see its receipt. Anyone you share it with can check it.</p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-2xl bg-sand-100 p-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={cx(
                  "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold transition",
                  filter === f.id ? "bg-white text-ink shadow-soft" : "text-ink/55 hover:text-ink"
                )}
              >
                {f.id !== "all" && <span className={cx("h-2 w-2 rounded-full", GOALS[f.id].swatch.bar)} />}
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {groups.length === 0 ? (
          <div className="mt-6">
            <EmptyState icon={ReceiptIcon} title={filter === "all" ? "No payments yet" : `Nothing for ${GOALS[filter].title} yet`}>
              <button
                type="button"
                onClick={() => onNavigate(filter === "all" ? "send" : GOALS[filter].tab)}
                className="mt-2 font-semibold text-moss-700 hover:underline"
              >
                {filter === "all" ? "Send your first payment" : `Go to ${GOALS[filter].title}`}
              </button>
            </EmptyState>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {days.map((day) => (
              <section key={day}>
                <h3 className="px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/40">{day}</h3>
                <div className="mt-1 space-y-0.5">
                  {groups
                    .filter((g) => g.day === day)
                    .map(({ key, receipts: list }) =>
                      list.length === 1 ? (
                        <Row key={key} receipt={list[0]} delivery={deliveryFor(list[0].id)} />
                      ) : (
                        <details key={key} className="group rounded-2xl open:bg-sand-50/60">
                          <summary className="flex cursor-pointer list-none items-center gap-3.5 rounded-2xl px-3 py-3 transition hover:bg-sand-50">
                            <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", GOALS.everyday.swatch.bg, GOALS.everyday.swatch.fg)}>
                              <Droplets className="h-[18px] w-[18px]" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">Daily support · {list.length} payments</p>
                              <p className="truncate text-xs text-ink/50">{list[0].counterparty} · tap to see each day</p>
                            </div>
                            <p className="shrink-0 text-sm font-semibold tabular-nums">
                              {send(list.reduce((sum, r) => sum + r.amountEur, 0))}
                            </p>
                            <ChevronDown className="-mr-1 h-4 w-4 shrink-0 text-ink/35 transition group-open:rotate-180" />
                          </summary>
                          <div className="ml-8 border-l border-sand-200 pb-2 pl-3">
                            {list.map((r) => (
                              <Row key={r.id} receipt={r} delivery={deliveryFor(r.id)} />
                            ))}
                          </div>
                        </details>
                      )
                    )}
                </div>
              </section>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
