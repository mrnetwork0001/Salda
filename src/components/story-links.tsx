"use client";

import { moneyOf } from "@/lib/corridors";
import type { SenderView } from "@/lib/types";
import { GOALS, goalTotals, type GoalId, type TabId } from "./story";
import { Card, cx } from "./ui";

/** "The rest of the story": the other two family goals, each with a live one-liner, shown beside every section. */
export function StoryLinks({
  current,
  state,
  onNavigate,
}: {
  current: GoalId;
  state: SenderView;
  onNavigate: (tab: TabId) => void;
}) {
  const totals = goalTotals(state);
  const { s: send, corridor } = moneyOf(state);
  const mum = corridor.people.mum;
  const others = (["everyday", "project", "circle"] as GoalId[]).filter((g) => g !== current);

  const status: Record<GoalId, string> = {
    everyday: (() => {
      const drip = state.drips[0];
      if (drip?.status === "ACTIVE") return `Day ${drip.ticks.filter((t) => t.ok).length} of ${drip.days} to ${drip.recipient}`;
      return totals.everyday.count ? `${send(totals.everyday.eur)} sent to ${mum} so far` : `Bills and daily money for ${mum}`;
    })(),
    project: (() => {
      const waiting = state.projects.flatMap((p) => p.milestones).filter((m) => m.status === "PROOF_SUBMITTED").length;
      if (waiting) return `${waiting} proof${waiting > 1 ? "s" : ""} waiting for your approval`;
      const locked = state.balance?.lockedEur ?? 0;
      if (locked > 0) return `${send(locked)} set aside for the builder`;
      return state.projects.length ? `${send(totals.project.eur)} paid for finished work` : "Pay builders only when work is done";
    })(),
    circle: (() => {
      const c = state.circle;
      if (c.status === "COLLECTING") {
        const contributors = c.members.filter((m) => m.id !== c.recipientId);
        const locked = contributors.filter((m) => c.locks.some((l) => l.memberId === m.id)).length;
        return `Round ${c.round} collecting: ${locked} of ${contributors.length} in`;
      }
      return `${send(c.contributionEur * (c.members.length - 1), 0)} pot each round, ${c.members.length} relatives`;
    })(),
  };

  return (
    <Card className="!p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/45">The rest of your family plan</p>
      <ul className="mt-3 space-y-2">
        {others.map((id) => {
          const g = GOALS[id];
          const Icon = g.icon;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onNavigate(g.tab)}
                className="flex w-full items-center gap-3 rounded-2xl border border-sand-200 p-3 text-left transition hover:border-sand-300 hover:bg-sand-50"
              >
                <span className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", g.swatch.bg, g.swatch.fg)}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{g.title}</span>
                  <span className="block truncate text-xs text-ink/55">{status[id]}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs leading-relaxed text-ink/45">
        One balance pays for all of it, and every payment lands in the same activity list with its own receipt.
      </p>
    </Card>
  );
}
