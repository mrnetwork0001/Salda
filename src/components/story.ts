// The thread that ties the app together: one person abroad looking after their family at home. The cast and
// currencies come from the active corridor (src/lib/corridors.ts): Milan → Lagos, or Kuala Lumpur → Surabaya.
// Every payment belongs to one of three family goals, and the Home screen asks "what needs you next?"
// across all of them. Kept in one place so Home, Activity and each section tell the same story.

import {
  Camera,
  Clock,
  Droplets,
  GraduationCap,
  HandCoins,
  HandHeart,
  HeartHandshake,
  House,
  KeyRound,
  Lock,
  Pill,
  PiggyBank,
  Send,
  ShoppingBasket,
  Users,
  Zap,
} from "lucide-react";
import type { ComponentType } from "react";
import { getCorridor, money, moneyOf, type CorridorId } from "@/lib/corridors";
import { duration } from "@/lib/format";
import type { PaymentRequestStatus, PublicPaymentRequest, ReceiptKind, SenderView } from "@/lib/types";

export type TabId = "home" | "send" | "protected" | "circle" | "activity" | "wallet";
export type GoalId = "everyday" | "project" | "circle";
type Icon = ComponentType<{ className?: string }>;

export interface Goal {
  id: GoalId;
  title: string;
  blurb: string;
  tab: TabId;
  icon: Icon;
  /** Tailwind classes for the goal's swatch: background, text, and bar colour. */
  swatch: { bg: string; fg: string; bar: string };
}

export const GOALS: Record<GoalId, Goal> = {
  everyday: {
    id: "everyday",
    title: "Everyday support",
    blurb: "Bills, data and a little every day for Mum",
    tab: "send",
    icon: HeartHandshake,
    swatch: { bg: "bg-moss-50", fg: "text-moss-700", bar: "bg-moss-500" },
  },
  project: {
    id: "project",
    title: "House project",
    blurb: "Building work at home, paid only when it is done",
    tab: "protected",
    icon: House,
    swatch: { bg: "bg-gold-100", fg: "text-gold-700", bar: "bg-gold-400" },
  },
  circle: {
    id: "circle",
    title: "Family circle",
    blurb: "Saving together with relatives, Ajo style",
    tab: "circle",
    icon: PiggyBank,
    swatch: { bg: "bg-clay-100", fg: "text-clay-600", bar: "bg-clay-600" },
  },
};

/** A goal's one-line description in a corridor's words: "for Mum" or "for Ibu", "Ajo style" or "arisan style". */
export function goalBlurb(id: GoalId, corridor: CorridorId | undefined): string {
  const c = getCorridor(corridor);
  if (id === "everyday") return `Bills, data and a little every day for ${c.people.mum}`;
  if (id === "circle") return c.circle.blurb;
  return GOALS[id].blurb;
}

export function goalOf(kind: ReceiptKind): Goal {
  if (kind === "milestone") return GOALS.project;
  if (kind === "circle") return GOALS.circle;
  return GOALS.everyday;
}

/** Money moved per goal, from the receipts. */
export function goalTotals(state: SenderView): Record<GoalId, { eur: number; count: number }> {
  const totals: Record<GoalId, { eur: number; count: number }> = {
    everyday: { eur: 0, count: 0 },
    project: { eur: 0, count: 0 },
    circle: { eur: 0, count: 0 },
  };
  for (const r of state.receipts) {
    const t = totals[goalOf(r.kind).id];
    t.eur += r.amountEur;
    t.count += 1;
  }
  return totals;
}

// ---------- Payment requests: "Mum asks, you pay" ----------

export const REQUEST_PURPOSES: { id: string; icon: Icon }[] = [
  { id: "Electricity", icon: Zap },
  { id: "School fees", icon: GraduationCap },
  { id: "Food", icon: ShoppingBasket },
  { id: "Medicine", icon: Pill },
  { id: "Rent", icon: KeyRound },
  { id: "Other", icon: HandHeart },
];

export function requestIcon(purpose: string): Icon {
  return REQUEST_PURPOSES.find((p) => p.id === purpose)?.icon ?? HandHeart;
}

/** "for electricity", or nothing when the purpose is "Other". */
export function purposePhrase(purpose: string): string {
  return purpose && purpose !== "Other" ? ` for ${purpose.toLowerCase()}` : "";
}

export const REQUEST_STATUS: Record<PaymentRequestStatus, { label: string; tone: "neutral" | "green" | "gold" | "red" }> = {
  OPEN: { label: "Waiting to be paid", tone: "gold" },
  PAID: { label: "Paid", tone: "green" },
  DECLINED: { label: "Declined", tone: "red" },
  EXPIRED: { label: "Expired", tone: "neutral" },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral" },
};

/** The message a family member sends with their request link. */
export function requestShareText(r: PublicPaymentRequest, url: string, localPerEur?: number): string {
  const m = money(r.corridor, localPerEur);
  const note = r.note ? ` (${r.note})` : "";
  return `${r.from} is asking for ${m.l(r.amountNgn)}, about ${m.s(r.amountEur)}${purposePhrase(r.purpose)}${note}. You can pay it in one tap here: ${url}`;
}

/** Requests that can still be paid right now. */
export function openRequests(state: SenderView, now: number): PublicPaymentRequest[] {
  return (state.requests ?? []).filter((r) => r.status === "OPEN" && Date.parse(r.expiresAt) > now);
}

export interface NextStep {
  id: string;
  goal: GoalId;
  icon: Icon;
  title: string;
  body: string;
  cta: string;
  tab: TabId;
  /** Opens a page instead of a tab, e.g. a payment request. */
  href?: string;
  /** "now" needs the sender; "waiting" is in someone else's hands; "idea" is a suggestion. */
  urgency: "now" | "waiting" | "idea";
}

/** What needs the sender next, across every goal, most urgent first. */
export function nextSteps(state: SenderView, now: number): NextStep[] {
  const steps: NextStep[] = [];
  const mo = moneyOf(state);
  const eur = mo.s;
  const mum = mo.corridor.people.mum;

  // Someone at home asked for money: the most direct thing the sender can do.
  for (const r of openRequests(state, now)) {
    steps.push({
      id: `request-${r.id}`,
      goal: "everyday",
      icon: requestIcon(r.purpose),
      title: `${r.from} asked for ${mo.l(r.amountNgn)}${purposePhrase(r.purpose)}`,
      body: `About ${eur(r.amountEur)}${r.note ? `: “${r.note}”` : ""}. Pay in one tap, with a receipt.`,
      cta: `Pay ${eur(r.amountEur)}`,
      tab: "send",
      href: `/q/${r.id}?from=app`,
      urgency: "now",
    });
  }

  // Jobs created on another device are followed there; they do not ask anything of this one.
  for (const p of state.projects.filter((x) => x.managedHere !== false)) {
    for (const m of p.milestones) {
      if (m.status === "PROOF_SUBMITTED") {
        steps.push({
          id: `proof-${m.id}`,
          goal: "project",
          icon: Camera,
          title: `${p.vendor} sent proof for “${m.title}”`,
          body: `Check the photo, then approve ${eur(m.amountEur)} or cancel.`,
          cta: "Review proof",
          tab: "protected",
          urgency: "now",
        });
      } else if (m.status === "LOCKED") {
        const left = m.expiresAt ? Date.parse(m.expiresAt) - now : 0;
        steps.push({
          id: `wait-${m.id}`,
          goal: "project",
          icon: Clock,
          title: `${eur(m.amountEur)} set aside for “${m.title}”`,
          body: `Waiting for ${p.vendor} to send proof. Comes back to you in ${duration(left)} if you do not approve.`,
          cta: "Open job",
          tab: "protected",
          urgency: "waiting",
        });
      }
    }
    const next = p.milestones.find((m) => m.status !== "RELEASED");
    if (next && (next.status === "PLANNED" || next.status === "REFUNDED") && !p.milestones.some((m) => m.status === "LOCKED" || m.status === "PROOF_SUBMITTED")) {
      steps.push({
        id: `ready-${next.id}`,
        goal: "project",
        icon: Lock,
        title: `Next stage of “${p.title}” is ready`,
        body: `Set aside ${eur(next.amountEur)} for “${next.title}” when ${p.vendor} is ready to start.`,
        cta: "Set aside",
        tab: "protected",
        urgency: "now",
      });
    }
  }
  if (state.projects.length === 0) {
    steps.push({
      id: "project-new",
      goal: "project",
      icon: House,
      title: "Paying for building work at home?",
      body: "Set money aside for the builder and release it only when you see the work done.",
      cta: "Start a protected job",
      tab: "protected",
      urgency: "idea",
    });
  }

  const c = state.circle;
  const contributors = c.members.filter((m) => m.id !== c.recipientId);
  const locked = contributors.filter((m) => c.locks.some((l) => l.memberId === m.id)).length;
  const recipient = c.members.find((m) => m.id === c.recipientId);
  const youIn = c.locks.some((l) => l.memberId === "m1");
  if (c.status === "COLLECTING") {
    const left = c.deadlineAt ? Date.parse(c.deadlineAt) - now : 0;
    steps.push({
      id: "circle-collecting",
      goal: "circle",
      icon: Users,
      title: youIn
        ? `Round ${c.round}: ${locked} of ${contributors.length} relatives are in`
        : `Round ${c.round} is collecting. You have not locked in yet`,
      body: `The pot goes to ${recipient?.name ?? "this round's member"} when everyone is in. Closes in ${duration(left)}.`,
      cta: youIn ? "See the circle" : "Lock in",
      tab: "circle",
      urgency: youIn ? "waiting" : "now",
    });
  } else {
    steps.push({
      id: "circle-start",
      goal: "circle",
      icon: HandCoins,
      title: c.status === "PAID_OUT" ? `Round ${c.round} paid out to ${recipient?.name}` : `Start round ${c.round} of the family circle`,
      body:
        c.status === "PAID_OUT"
          ? "Start the next round when the family is ready."
          : `Everyone puts in ${eur(c.contributionEur, 0)}. Nobody loses money if someone does not pay.`,
      cta: "Open circle",
      tab: "circle",
      urgency: "idea",
    });
  }

  const drip = state.drips[0];
  if (drip?.status === "ACTIVE") {
    const sent = drip.ticks.filter((t) => t.ok).length;
    steps.push({
      id: "drip-active",
      goal: "everyday",
      icon: Droplets,
      title: `Day ${sent} of ${drip.days} sent to ${drip.recipient}`,
      body: `${eur(drip.amountEur)} arrives every day without you doing anything.`,
      cta: "Watch it",
      tab: "send",
      urgency: "waiting",
    });
  } else if (!drip) {
    steps.push({
      id: "drip-new",
      goal: "everyday",
      icon: Droplets,
      title: `Send ${mum} a little every day`,
      body: "Small daily amounts instead of one lump sum. Each one costs almost nothing.",
      cta: "Set up daily support",
      tab: "send",
      urgency: "idea",
    });
  }
  if (!state.receipts.some((r) => r.kind === "direct")) {
    steps.push({
      id: "send-first",
      goal: "everyday",
      icon: Send,
      title: `Top up ${mum}’s electricity`,
      body: "Pay a bill or send support, with a receipt for each.",
      cta: "Send money",
      tab: "send",
      urgency: "idea",
    });
  }

  const order = { now: 0, waiting: 1, idea: 2 };
  return steps.sort((a, b) => order[a.urgency] - order[b.urgency]);
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
