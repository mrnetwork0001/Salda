// Live exchange rates for the recipient currencies.
//
// Source: ExchangeRate-API's free open endpoint (no key), which updates once a
// day. Rates are cached in memory and in data/fx.json, refreshed every few
// hours by the background engine, and fall back to the last good copy, then to
// fixed figures, if the source cannot be reached. Every view says which one it
// used, so the app never passes off a fixed figure as a live one.
//
// Server only.

import fs from "fs";
import path from "path";
import type { RateInfo } from "./types";
import { dataDir } from "./world";

const SOURCE_URL = "https://open.er-api.com/v6/latest/EUR";
export const FX_PROVIDER = { name: "ExchangeRate-API", url: "https://www.exchangerate-api.com" };
/** Used when the main source is down: same rates, published daily on a CDN. */
const BACKUP_URL = "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json";
const BACKUP_PROVIDER = { name: "fawazahmed0 currency-api", url: "https://github.com/fawazahmed0/exchange-api" };
const REFRESH_MS = 3 * 60 * 60 * 1000;

/** Used only when no live rate has ever been fetched. */
const FALLBACK = { NGN: 1710, MYR: 4.8, IDR: 4.8 * 4350 };

export interface FxRates {
  /** Units of each currency per 1 EUR. */
  rates: { NGN: number; MYR: number; IDR: number };
  /** When the provider last updated these rates. */
  asOf: string;
  /** When Salda fetched them. */
  fetchedAt: string;
  live: boolean;
  /** Which source they came from (the main one when missing). */
  provider?: { name: string; url: string };
}

interface Globals {
  __saldaFx?: FxRates;
  __saldaFxLoading?: Promise<void>;
}
const g = globalThis as unknown as Globals;

function cacheFile(): string {
  return path.join(dataDir(), "fx.json");
}

function readCache(): FxRates | undefined {
  try {
    const parsed = JSON.parse(fs.readFileSync(cacheFile(), "utf8")) as FxRates;
    if (parsed?.rates?.NGN > 0 && parsed.rates.MYR > 0 && parsed.rates.IDR > 0) return parsed;
  } catch {
    // No cache yet.
  }
  return undefined;
}

/** The rates in use right now. Never blocks: returns the cached copy or the fallback. */
export function getFx(): FxRates {
  g.__saldaFx ??= readCache();
  return (
    g.__saldaFx ?? {
      rates: FALLBACK,
      asOf: "",
      fetchedAt: "",
      live: false,
    }
  );
}

/** Fetch fresh rates if the cached ones are older than the refresh interval. */
export function refreshFx(force = false): Promise<void> {
  const current = getFx();
  const age = current.fetchedAt ? Date.now() - Date.parse(current.fetchedAt) : Infinity;
  if (!force && current.live && age < REFRESH_MS) return Promise.resolve();
  g.__saldaFxLoading ??= (async () => {
    try {
      const next = await fromMain().catch(fromBackup);
      g.__saldaFx = next;
      fs.mkdirSync(dataDir(), { recursive: true });
      fs.writeFileSync(cacheFile(), JSON.stringify(next, null, 2));
    } catch (err) {
      console.warn("[salda] exchange rates not refreshed:", err instanceof Error ? err.message : err);
    } finally {
      g.__saldaFxLoading = undefined;
    }
  })();
  return g.__saldaFxLoading;
}

async function fromMain(): Promise<FxRates> {
  const res = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
  const body = (await res.json()) as { result?: string; rates?: Record<string, number>; time_last_update_unix?: number };
  const r = body.rates ?? {};
  if (body.result !== "success" || !(r.NGN > 0 && r.MYR > 0 && r.IDR > 0)) throw new Error("Unexpected FX response");
  return {
    rates: { NGN: r.NGN, MYR: r.MYR, IDR: r.IDR },
    asOf: body.time_last_update_unix ? new Date(body.time_last_update_unix * 1000).toISOString() : new Date().toISOString(),
    fetchedAt: new Date().toISOString(),
    live: true,
    provider: FX_PROVIDER,
  };
}

async function fromBackup(): Promise<FxRates> {
  const res = await fetch(BACKUP_URL, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
  const body = (await res.json()) as { date?: string; eur?: Record<string, number> };
  const r = body.eur ?? {};
  if (!(r.ngn > 0 && r.myr > 0 && r.idr > 0)) throw new Error("Unexpected backup FX response");
  return {
    rates: { NGN: r.ngn, MYR: r.myr, IDR: r.idr },
    asOf: body.date ? new Date(`${body.date}T00:00:00Z`).toISOString() : new Date().toISOString(),
    fetchedAt: new Date().toISOString(),
    live: true,
    provider: BACKUP_PROVIDER,
  };
}

/** What views carry about the rate, so every page can say where it came from. */
export function rateInfo(): RateInfo {
  const fx = getFx();
  const provider = fx.provider ?? FX_PROVIDER;
  return { live: fx.live, asOf: fx.asOf, provider: provider.name, providerUrl: provider.url };
}
