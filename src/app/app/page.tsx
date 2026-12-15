"use client";

import { useEffect, useState } from "react";
import { List, Send, ShieldCheck, Terminal, Users } from "lucide-react";
import { ActivityPanel } from "@/components/activity-panel";
import { CirclePanel } from "@/components/circle-panel";
import { Inspector } from "@/components/inspector";
import { ProtectedPanel } from "@/components/protected-panel";
import { SendPanel } from "@/components/send-panel";
import { cx, Logo, ModeBadge, Toast } from "@/components/ui";
import { useSalda } from "@/components/use-salda";
import { eur, ngn } from "@/lib/format";

const TABS = [
  { id: "send", label: "Send", icon: Send },
  { id: "protected", label: "Protected", icon: ShieldCheck },
  { id: "circle", label: "Circle", icon: Users },
  { id: "activity", label: "Activity", icon: List },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function Dashboard() {
  const [tab, setTab] = useState<TabId>("send");
  const [inspector, setInspector] = useState(false);
  const salda = useSalda(inspector);

  // Deep links: /app?tab=protected opens a section, ?inspector=1 opens the Inspector.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const wanted = query.get("tab");
    if (TABS.some((t) => t.id === wanted)) setTab(wanted as TabId);
    if (query.get("inspector") === "1") setInspector(true);
  }, []);
  const { state } = salda;

  if (!state) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <Logo />
        <p className="text-sm text-ink/60">{salda.loadError ? `Cannot load Salda: ${salda.loadError}` : "Loading…"}</p>
      </main>
    );
  }

  const openJobs = state.projects.reduce(
    (count, p) => count + p.milestones.filter((m) => m.status === "LOCKED" || m.status === "PROOF_SUBMITTED").length,
    0
  );

  return (
    <div className="min-h-screen pb-28 sm:pb-12">
      <header className="sticky top-0 z-30 border-b border-sand-200 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex max-w-[calc(75%+10.5rem)] items-center justify-between px-4 py-3">
          <Logo />
          <div className="flex items-center gap-2">
            <ModeBadge mode={state.mode} />
            <button
              onClick={() => setInspector(true)}
              title="See the raw Fiber Network calls"
              className="inline-flex items-center gap-1.5 rounded-lg border border-sand-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-ink/70 hover:bg-sand-50"
            >
              <Terminal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Inspector</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[calc(50%+21rem)] space-y-5 px-4 pt-5">
        {state.nodeError && (
          <div role="alert" className="rounded-xl bg-clay-100 p-4 text-sm text-clay-600">
            <strong>Payments are unavailable.</strong> Salda cannot reach its Fiber node, so nothing can be sent right
            now. <span className="opacity-80">({state.nodeError})</span>
          </div>
        )}

        <section className="rounded-2xl bg-moss-800 p-5 text-white shadow-lift">
          <p className="text-sm text-white/65">Available to send</p>
          <p className="mt-1 font-display text-4xl font-semibold tabular-nums tracking-tight">
            {state.balance ? eur(state.balance.availableEur) : "—"}
          </p>
          <p className="mt-1 text-sm text-white/65">
            {state.balance ? `about ${ngn(state.balance.availableEur * state.eurNgn)}` : "Balance unavailable"}
          </p>
          {state.balance && state.balance.lockedEur > 0 && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
              <ShieldCheck className="h-3.5 w-3.5 text-moss-200" />
              {eur(state.balance.lockedEur)} set aside in protected payments
            </p>
          )}
          {state.mode === "sim" && (
            <p className="mt-3 text-xs text-white/50">Demo money. This is a simulated balance, not real funds.</p>
          )}
        </section>

        {/* Tabs sit above the content on wide screens and at the thumb on phones. */}
        <nav className="hidden rounded-xl border border-sand-200 bg-white p-1 sm:flex" aria-label="Sections">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={cx(
                "flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition",
                tab === id ? "bg-moss-600 text-white" : "text-ink/60 hover:text-ink"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
              {id === "protected" && openJobs > 0 && (
                <span className="rounded-full bg-gold-400 px-1.5 text-[11px] text-ink">{openJobs}</span>
              )}
            </button>
          ))}
        </nav>

        <div key={tab} className="animate-rise">
          {tab === "send" && <SendPanel salda={salda} state={state} />}
          {tab === "protected" && <ProtectedPanel salda={salda} state={state} />}
          {tab === "circle" && <CirclePanel salda={salda} state={state} />}
          {tab === "activity" && <ActivityPanel state={state} />}
        </div>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-sand-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
        aria-label="Sections"
      >
        <div className="mx-auto flex max-w-[calc(50%+21rem)]">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={cx(
                "relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold",
                tab === id ? "text-moss-700" : "text-ink/45"
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
              {id === "protected" && openJobs > 0 && (
                <span className="absolute right-[calc(50%-18px)] top-1.5 h-2 w-2 rounded-full bg-gold-400" />
              )}
            </button>
          ))}
        </div>
      </nav>

      {inspector && <Inspector salda={salda} state={state} onClose={() => setInspector(false)} />}
      {salda.toast && <Toast message={salda.toast.message} tone={salda.toast.tone} />}
    </div>
  );
}
