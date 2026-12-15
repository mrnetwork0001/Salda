"use client";

import { useEffect, useRef, useState } from "react";
import { Compass, KeyRound, LayoutDashboard, List, Send, ShieldCheck, Terminal, Users, X } from "lucide-react";
import { ActivityPanel } from "@/components/activity-panel";
import { AppSidebar, type NavItem } from "@/components/app-sidebar";
import { CirclePanel } from "@/components/circle-panel";
import { CorridorSwitch } from "@/components/corridor-switch";
import { HomePanel } from "@/components/home-panel";
import { OwnWalletPanel } from "@/components/own-wallet-panel";
import { Inspector } from "@/components/inspector";
import { ProtectedPanel } from "@/components/protected-panel";
import { SendPanel } from "@/components/send-panel";
import { Tour } from "@/components/tour";
import { greeting, type TabId } from "@/components/story";
import { Avatar, buttonClass, cx, Logo, ModeBadge, Toast } from "@/components/ui";
import { MoneyProvider } from "@/components/use-money";
import { OwnWalletProvider } from "@/components/use-own-wallet";
import { useSalda } from "@/components/use-salda";
import { getCorridor, isCorridorId, moneyOf, type CorridorId } from "@/lib/corridors";

const TAB_IDS: TabId[] = ["home", "send", "protected", "circle", "activity", "wallet"];

const titles = (mum: string): Record<TabId, { title: string; sub: string }> => ({
  home: { title: "Home", sub: "Your family at home, in one place" },
  send: { title: "Send money", sub: `Everyday support: bills, data and daily money for ${mum}` },
  protected: { title: "Protected payments", sub: "House project: pay builders only when the work is done" },
  circle: { title: "Family circle", sub: "Save together with relatives, all or nothing" },
  activity: { title: "Activity", sub: "Every payment, with a receipt anyone can check" },
  wallet: { title: "Your own wallet", sub: "Money in a channel only this browser can sign for" },
});

const SIDEBAR_KEY = "salda.sidebar";
const TOUR_KEY = "salda.tourBanner";

export default function Dashboard() {
  const [tab, setTabState] = useState<TabId>("home");
  const [inspector, setInspector] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [touring, setTouring] = useState(false);
  const [tourBanner, setTourBanner] = useState(false);
  const salda = useSalda(inspector);
  const wantedCorridor = useRef<CorridorId | null>(null);

  // Deep links: /app?tab=protected opens a section, ?inspector=1 opens the Inspector,
  // ?corridor=my-id switches to the Malaysia → Indonesia world (and eu-ng back).
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const wanted = query.get("tab");
    if (TAB_IDS.includes(wanted as TabId)) setTabState(wanted as TabId);
    if (query.get("inspector") === "1") setInspector(true);
    // ?tour=1 starts the guided tour (linked from JUDGES.md). Dropped from the URL so a reload does not restart it.
    if (query.get("tour") === "1") {
      setTouring(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("tour");
      window.history.replaceState(null, "", url);
    }
    try {
      setTourBanner(localStorage.getItem(TOUR_KEY) !== "hidden");
    } catch {
      setTourBanner(true);
    }
    const corridor = query.get("corridor");
    if (isCorridorId(corridor)) wantedCorridor.current = corridor;
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "collapsed");
    } catch {
      /* storage unavailable */
    }
  }, []);

  // Apply a ?corridor= deep link once the first state arrives, then drop it from the URL so a reload
  // does not undo a later switch.
  const { state: loaded, act } = salda;
  useEffect(() => {
    const wanted = wantedCorridor.current;
    if (!loaded || !wanted) return;
    wantedCorridor.current = null;
    const url = new URL(window.location.href);
    url.searchParams.delete("corridor");
    window.history.replaceState(null, "", url);
    if (loaded.corridor !== wanted) void act({ type: "set_corridor", corridor: wanted }, "Switching");
  }, [loaded, act]);

  async function switchCorridor(id: CorridorId) {
    const res = await salda.act({ type: "set_corridor", corridor: id }, "Switching");
    if (res.ok) {
      const c = getCorridor(id);
      salda.notify(`Now showing ${c.label}: ${c.sender.city} to ${c.recipient.city}`);
    }
  }

  function setTab(next: TabId) {
    setTabState(next);
    const url = new URL(window.location.href);
    if (next === "home") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function hideTourBanner() {
    setTourBanner(false);
    try {
      localStorage.setItem(TOUR_KEY, "hidden");
    } catch {
      /* storage unavailable */
    }
  }

  function toggleSidebar() {
    setCollapsed((c) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, c ? "expanded" : "collapsed");
      } catch {
        /* storage unavailable */
      }
      return !c;
    });
  }

  const { state } = salda;

  if (!state) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <Logo />
        <p className="text-sm text-ink/60">{salda.loadError ? `Cannot load Salda: ${salda.loadError}` : "Loading…"}</p>
      </main>
    );
  }

  const corridor = getCorridor(state.corridor);
  const TITLES = titles(corridor.people.mum);
  const openJobs = state.projects.reduce(
    (count, p) => count + p.milestones.filter((m) => m.status === "LOCKED" || m.status === "PROOF_SUBMITTED").length,
    0
  );
  const proofWaiting = state.projects.some((p) => p.milestones.some((m) => m.status === "PROOF_SUBMITTED"));
  const circleOpen = state.circle.status === "COLLECTING";

  const groups: { title: string; items: NavItem<TabId>[] }[] = [
    { title: "Overview", items: [{ id: "home", label: "Home", icon: LayoutDashboard }] },
    {
      title: "Look after family",
      items: [
        { id: "send", label: "Send money", icon: Send },
        { id: "protected", label: "Protected payments", icon: ShieldCheck, badge: openJobs ? String(openJobs) : undefined },
        { id: "circle", label: "Family circle", icon: Users, badge: circleOpen ? "Live" : undefined },
      ],
    },
    { title: "Records", items: [{ id: "activity", label: "Activity", icon: List, badge: state.receipts.length ? String(state.receipts.length) : undefined }] },
    { title: "Your keys", items: [{ id: "wallet", label: "Your own wallet", icon: KeyRound }] },
  ];
  const mobileTabs = [
    { id: "home" as const, label: "Home", icon: LayoutDashboard, dot: proofWaiting },
    { id: "send" as const, label: "Send", icon: Send, dot: false },
    { id: "protected" as const, label: "Protected", icon: ShieldCheck, dot: openJobs > 0 },
    { id: "circle" as const, label: "Circle", icon: Users, dot: circleOpen },
    { id: "activity" as const, label: "Activity", icon: List, dot: false },
    { id: "wallet" as const, label: "Wallet", icon: KeyRound, dot: false },
  ];

  return (
    <MoneyProvider value={moneyOf(state)}>
      <OwnWalletProvider>
      <div className="flex min-h-screen">
        <AppSidebar
          groups={groups}
          current={tab}
          onSelect={setTab}
          collapsed={collapsed}
          onToggle={toggleSidebar}
          onInspector={() => setInspector(true)}
          state={state}
        />

        <div className="min-w-0 flex-1 pb-28 lg:pb-16">
          <header className="sticky top-0 z-20 border-b border-sand-200/80 bg-paper/85 backdrop-blur-md">
            <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-10 lg:py-4">
              <div className="min-w-0">
                <span className="lg:hidden">
                  <Logo href="/" />
                </span>
                <div className="hidden lg:block">
                  {/* The section's one-liner sits above its title, so neither is cut off next to the header controls. */}
                  <p className="truncate text-xs font-medium text-ink/45">{tab === "home" ? greeting() : TITLES[tab].sub}</p>
                  <h1 className="truncate font-display text-2xl font-semibold tracking-tight">
                    {TITLES[tab].title}
                    {tab === "home" && (
                      <span className="ml-3 hidden align-middle font-sans text-sm font-normal text-ink/50 xl:inline">{TITLES[tab].sub}</span>
                    )}
                  </h1>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <CorridorSwitch
                  value={state.corridor}
                  onChange={switchCorridor}
                  busy={salda.busy === "Switching"}
                  className="hidden md:grid"
                />
                <button
                  type="button"
                  onClick={() => setTouring(true)}
                  title="A guided walk through the app, step by step"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-moss-200 bg-moss-50 px-3 text-xs font-semibold text-moss-700 shadow-sm transition hover:bg-moss-100"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span className="xl:hidden">Tour</span>
                  <span className="hidden xl:inline">Take the tour</span>
                </button>
                <ModeBadge mode={state.mode} />
                <button
                  onClick={() => setInspector(true)}
                  title="See the raw Fiber Network calls"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-sand-300 bg-white px-3 text-xs font-semibold text-ink/70 shadow-sm transition hover:bg-sand-50 hover:text-ink"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Inspector</span>
                </button>
                <span
                  title={`You send from ${corridor.sender.place}`}
                  className="hidden items-center gap-2 rounded-full border border-sand-200 bg-white py-1 pl-1 pr-3 shadow-sm 2xl:inline-flex"
                >
                  <Avatar name="You" size="sm" className="ring-0" />
                  <span className="text-xs font-semibold text-ink/70">{corridor.sender.city}</span>
                </span>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-10 lg:pt-8">
            <div className="mb-5 lg:hidden">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-ink/45">{tab === "home" ? greeting() : "Salda"}</p>
                <CorridorSwitch
                  value={state.corridor}
                  onChange={switchCorridor}
                  busy={salda.busy === "Switching"}
                  compact
                  className="md:hidden"
                />
              </div>
              <h1 className="font-display text-2xl font-semibold tracking-tight">{TITLES[tab].title}</h1>
              <p className="text-sm text-ink/55">{TITLES[tab].sub}</p>
            </div>

            {state.nodeError && (
              <div role="alert" className="mb-6 rounded-2xl bg-clay-100 p-4 text-sm text-clay-600">
                <strong>Payments are unavailable.</strong> Salda cannot reach its Fiber node, so nothing can be sent right
                now. <span className="opacity-80">({state.nodeError})</span>
              </div>
            )}

            {/* Keyed by corridor too: switching worlds remounts every panel with that corridor's defaults. */}
            <div key={`${state.corridor}:${tab}`} className="animate-rise">
              {tab === "home" && tourBanner && <TourBanner onStart={() => setTouring(true)} onHide={hideTourBanner} />}
              {tab === "home" && <HomePanel state={state} onNavigate={setTab} />}
              {tab === "send" && <SendPanel salda={salda} state={state} onNavigate={setTab} />}
              {tab === "protected" && <ProtectedPanel salda={salda} state={state} onNavigate={setTab} />}
              {tab === "circle" && <CirclePanel salda={salda} state={state} onNavigate={setTab} />}
              {tab === "activity" && <ActivityPanel state={state} onNavigate={setTab} />}
              {tab === "wallet" && <OwnWalletPanel state={state} onNavigate={setTab} />}
            </div>
          </main>
        </div>

        <nav
          className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-sand-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
          aria-label="Sections"
        >
          <div className="mx-auto flex max-w-xl">
            {mobileTabs.map(({ id, label, icon: Icon, dot }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                aria-current={tab === id ? "page" : undefined}
                className={cx(
                  "relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors",
                  tab === id ? "text-moss-700" : "text-ink/45"
                )}
              >
                {tab === id && <span className="absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-moss-600" />}
                <Icon className="h-5 w-5" />
                {label}
                {dot && <span className="absolute right-[calc(50%-18px)] top-1.5 h-2 w-2 rounded-full bg-gold-400" />}
              </button>
            ))}
          </div>
        </nav>

        {inspector && <Inspector salda={salda} state={state} onClose={() => setInspector(false)} />}
        {touring && (
          <Tour
            state={state}
            onClose={() => setTouring(false)}
            onTab={(next) => {
              if (next !== tab) setTab(next);
            }}
            onInspector={setInspector}
          />
        )}
        {salda.toast && <Toast message={salda.toast.message} tone={salda.toast.tone} />}
      </div>
      </OwnWalletProvider>
    </MoneyProvider>
  );
}

/** On Home: an invitation to the guided tour for anyone seeing Salda for the first time. */
function TourBanner({ onStart, onHide }: { onStart: () => void; onHide: () => void }) {
  return (
    <div className="relative mb-6 flex flex-col gap-4 overflow-hidden rounded-3xl border border-moss-200/70 bg-gradient-to-r from-moss-50 via-white to-gold-100/50 p-4 pr-12 shadow-soft sm:flex-row sm:items-center sm:p-5 sm:pr-14">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-moss-600 to-moss-800 text-white shadow-button">
        <Compass className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">New here? Take the 90-second tour</p>
        <p className="mt-0.5 text-sm leading-relaxed text-ink/60">
          It walks you through the whole story, from an everyday payment home to the raw Fiber calls behind it.
          You press the buttons; the tour never pays for you.
        </p>
      </div>
      <button type="button" onClick={onStart} className={cx(buttonClass("primary", "md"), "shrink-0 sm:min-w-[160px]")}>
        Take the tour
      </button>
      <button
        type="button"
        onClick={onHide}
        aria-label="Hide this"
        title="Hide this. The tour stays in the header."
        className="absolute right-2.5 top-2.5 rounded-lg p-1.5 text-ink/35 transition hover:bg-white hover:text-ink/70"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
