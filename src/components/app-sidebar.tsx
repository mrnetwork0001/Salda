"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { ChevronLeft, Terminal, Wallet } from "lucide-react";
import { moneyOf, rateSourceLine, rateWord } from "@/lib/corridors";
import type { SenderView } from "@/lib/types";
import { CKB } from "./own-wallet";
import { cx, SaldaTile } from "./ui";
import { useOwnWallet } from "./use-own-wallet";

export interface NavItem<Id extends string> {
  id: Id;
  label: string;
  icon: ComponentType<{ className?: string }>;
  badge?: string;
}

/**
 * Desktop navigation (≥ 1024 px): brand, grouped sections, and a wallet card pinned at the bottom. Collapses to a
 * 76 px icon rail whose labels become hover tips. Phones use the bottom tab bar instead.
 */
export function AppSidebar<Id extends string>({
  groups,
  current,
  onSelect,
  collapsed,
  onToggle,
  onInspector,
  state,
}: {
  groups: { title: string; items: NavItem<Id>[] }[];
  current: Id;
  onSelect: (id: Id) => void;
  collapsed: boolean;
  onToggle: () => void;
  onInspector: () => void;
  state: SenderView;
}) {
  const live = state.mode === "live";
  const { s: send, rate, corridor } = moneyOf(state);
  const online = state.nodes.length > 0 && state.nodes.every((n) => n.reachable);
  // The sender's own channel, when there is one: shown under the demo balance Salda holds, so the two are not confused.
  const own = useOwnWallet();
  const ownEur = own.channel?.ready ? Number(own.spendable) / Number(CKB) / (own.cfg?.unitsPerEur || 1) : null;

  return (
    <aside
      aria-label="App navigation"
      className={cx(
        "no-print sticky top-0 z-30 hidden h-screen shrink-0 flex-col border-r border-sand-200 bg-sand-50/80 backdrop-blur transition-[width,padding] duration-300 ease-out lg:flex",
        collapsed ? "w-[76px] px-3" : "w-[256px] px-4"
      )}
    >
      <div className={cx("flex h-16 items-center", collapsed ? "justify-center" : "px-1.5")}>
        <Link href="/" aria-label="Salda home" className="flex min-w-0 items-center gap-2.5">
          <SaldaTile className="h-9 w-9 rounded-xl" />
          {!collapsed && <span className="font-display text-xl font-semibold tracking-tight">Salda</span>}
        </Link>
      </div>

      <button
        type="button"
        onClick={onToggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
        className="absolute -right-3 top-[22px] z-10 flex h-6 w-6 items-center justify-center rounded-full border border-sand-200 bg-white text-ink/50 shadow-sm transition hover:text-ink"
      >
        <ChevronLeft className={cx("h-3.5 w-3.5 transition-transform duration-300", collapsed && "rotate-180")} />
      </button>

      <GlideNav dep={`${current}:${collapsed}`} scroll={!collapsed}>
        {groups.map((g, gi) => (
          <div key={g.title} className={cx(gi > 0 && "mt-5")}>
            {collapsed ? (
              gi > 0 && <div className="mx-3 mb-3 h-px bg-sand-200" />
            ) : (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/40">{g.title}</p>
            )}
            <ul className="space-y-0.5">
              {g.items.map((item) => (
                <li key={item.id}>
                  <SideButton
                    item={item}
                    active={item.id === current}
                    collapsed={collapsed}
                    onClick={() => onSelect(item.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="mt-5">
          {collapsed ? (
            <div className="mx-3 mb-3 h-px bg-sand-200" />
          ) : (
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/40">Under the hood</p>
          )}
          <SideButton
            item={{ id: "inspector", label: "Fiber Inspector", icon: Terminal }}
            active={false}
            collapsed={collapsed}
            onClick={onInspector}
          />
        </div>
      </GlideNav>

      <div className="space-y-3 pb-4">
        <Tip label={live ? "Live Fiber network" : "Simulated network"} collapsed={collapsed}>
          <p className={cx("flex items-center gap-2 text-xs font-medium text-ink/55", collapsed ? "justify-center" : "px-3")}>
            <span className="relative flex h-2 w-2">
              <span
                className={cx(
                  "absolute inline-flex h-full w-full animate-ping rounded-full opacity-60",
                  online ? (live ? "bg-moss-500" : "bg-gold-400") : "bg-clay-600"
                )}
              />
              <span
                className={cx(
                  "relative inline-flex h-2 w-2 rounded-full",
                  online ? (live ? "bg-moss-500" : "bg-gold-400") : "bg-clay-600"
                )}
              />
            </span>
            {!collapsed && (
              <span className="truncate">
                {live ? "Live Fiber network" : "Simulated network"} · {online ? "online" : "offline"}
              </span>
            )}
          </p>
        </Tip>

        {collapsed ? (
          <Tip label={state.balance ? `${send(state.balance.availableEur)} available` : "Balance unavailable"} collapsed>
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-moss-700 shadow-soft ring-1 ring-sand-200">
              <Wallet className="h-5 w-5" />
            </span>
          </Tip>
        ) : (
          <div className="overflow-hidden rounded-2xl bg-moss-900 p-4 text-white shadow-lift">
            <div className="flex items-center justify-between">
              <p className="text-xs text-white/60">
                {ownEur !== null ? "Demo balance, held by Salda" : state.wallet ? "Your test wallet" : "Available to send"}
              </p>
              <Wallet className="h-4 w-4 text-moss-200" />
            </div>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
              {state.balance ? send(state.balance.availableEur) : "–"}
            </p>
            {state.balance && state.balance.lockedEur > 0 ? (
              <p className="mt-1 text-xs text-white/60">{send(state.balance.lockedEur)} set aside</p>
            ) : (
              <p className="mt-1 text-xs text-white/60">Nothing set aside</p>
            )}
            {ownEur !== null && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="text-xs text-white/60">Your own wallet</p>
                <p className="mt-0.5 font-display text-lg font-semibold tabular-nums">{send(ownEur)}</p>
                <p className="truncate text-[11px] text-white/45">
                  {own.funder ? `Funded from ${own.funder.name} · ` : ""}keys in this browser
                </p>
              </div>
            )}
            <div className="mt-3 border-t border-white/10 pt-3" title={`${corridor.label}. ${rateSourceLine(state.rate)}.`}>
              <p className="flex items-center gap-1.5 truncate text-xs font-medium text-white/80">
                <span aria-hidden className="tracking-[-0.12em]">
                  {corridor.sender.flag}
                  {corridor.recipient.flag}
                </span>
                {corridor.sender.city} to {corridor.recipient.city}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-white/45">{rate}, {rateWord(state.rate)}</p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

function SideButton({
  item,
  active,
  collapsed,
  onClick,
}: {
  item: { id: string; label: string; icon: ComponentType<{ className?: string }>; badge?: string };
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <Tip label={item.label} collapsed={collapsed}>
      <button
        type="button"
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        data-glide={active ? "active" : "item"}
        className={cx(
          "relative z-[1] flex h-11 w-full items-center rounded-xl text-[14.5px] transition-colors",
          collapsed ? "justify-center" : "gap-3 px-3",
          active ? "font-semibold text-ink" : "text-ink/60 hover:text-ink"
        )}
      >
        {active && !collapsed && (
          <span aria-hidden className="absolute -left-4 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-moss-600" />
        )}
        <Icon className={cx("h-[19px] w-[19px] shrink-0", active ? "text-moss-600" : "")} />
        {!collapsed && <span className="flex-1 truncate text-left">{item.label}</span>}
        {item.badge &&
          (collapsed ? (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gold-400 ring-2 ring-sand-50" />
          ) : (
            <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-gold-700">
              {item.badge}
            </span>
          ))}
      </button>
    </Tip>
  );
}

/** A label that appears beside the rail on hover, only while the sidebar is collapsed. */
function Tip({ label, collapsed, children }: { label: string; collapsed: boolean; children: ReactNode }) {
  if (!collapsed) return <>{children}</>;
  return (
    <div className="group/tip relative" title={label}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-lift transition-opacity group-hover/tip:opacity-100"
      >
        {label}
      </span>
    </div>
  );
}

/** One soft pill that glides to the hovered item and settles back on the current one. */
function GlideNav({ dep, scroll, children }: { dep: string; scroll: boolean; children: ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  const [box, setBox] = useState({ y: 0, h: 0, on: false });

  const moveTo = (el: Element | null) => {
    const n = nav.current;
    if (!n || !(el instanceof HTMLElement)) return setBox((b) => ({ ...b, on: false }));
    const r = el.getBoundingClientRect();
    const nr = n.getBoundingClientRect();
    setBox({ y: r.top - nr.top + n.scrollTop, h: r.height, on: true });
  };
  const toActive = () => moveTo(nav.current?.querySelector('[data-glide="active"]') ?? null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(toActive, [dep]);
  useLayoutEffect(() => {
    const n = nav.current;
    if (!n || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => toActive());
    ro.observe(n);
    // Web fonts change the height of the group titles after first paint: settle the pill again once they load.
    void document.fonts?.ready.then(() => toActive());
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <nav
      ref={nav}
      aria-label="Sections"
      className={cx("relative mt-4 min-h-0 flex-1", scroll && "overflow-y-auto [scrollbar-width:none]")}
      onPointerOver={(e) => {
        const target = (e.target as Element).closest("[data-glide]");
        if (target) moveTo(target);
      }}
      onPointerLeave={toActive}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-0 rounded-xl bg-white shadow-soft ring-1 ring-sand-200 transition-[transform,height,opacity] duration-200 ease-out"
        style={{ transform: `translateY(${box.y}px)`, height: box.h, opacity: box.on ? 1 : 0 }}
      />
      {children}
    </nav>
  );
}
