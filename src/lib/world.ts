// Which "world" the current work belongs to: a corridor, and the guest wallet
// whose data it is.
//
// Each corridor is its own world with its own data file, cast, circle and (in
// simulated mode) its own simulated channels, so receipts, jobs and circle
// members never mix between Europe → Nigeria and Malaysia → Indonesia.
//
// Each guest wallet (one per browser, keyed by the hash of its device secret)
// has its own worlds too, under data/wallets/<wallet>/, so every visitor sees
// only their own payments, jobs, circle and requests. Work with no wallet runs
// in the shared worlds in data/ (scripts, and data made before guest wallets).
//
//  - The active corridor is what a wallet's app shows, kept in its profile
//    (data/wallets/<wallet>/profile.json), or in data/salda-settings.json for
//    the shared worlds.
//  - Public links (vendor, checker, request, receipt) belong to the world they
//    were made in: their routes look the link up and run inside that world.
//
// Server only.

import fs from "fs";
import os from "os";
import path from "path";
import { randomBytes } from "crypto";
import { AsyncLocalStorage } from "async_hooks";
import { corridorIdOf, DEFAULT_CORRIDOR, isCorridorId, type CorridorId } from "./corridors";

export function dataDir(): string {
  if (process.env.SALDA_DATA_DIR) return process.env.SALDA_DATA_DIR;
  // Serverless hosts only allow writes under the temp directory.
  if (process.env.VERCEL) return path.join(os.tmpdir(), "salda");
  return path.join(process.cwd(), "data");
}

/** A world: a corridor, in a guest wallet or (wallet null) in the shared data. */
export interface WorldKey {
  corridor: CorridorId;
  wallet: string | null;
}

/** A stable string for a world, for caches and de-duplication. */
export function worldId(key: WorldKey): string {
  return `${key.wallet ?? "shared"}:${key.corridor}`;
}

/** The profile a guest wallet keeps next to its worlds. */
export interface WalletProfile {
  /** Safe to share: identifies the wallet in a family member's "ask" link. */
  publicId: string;
  corridor: CorridorId;
  createdAt: string;
}

interface Globals {
  // One instance for the whole process: Next.js may load this module more than once in development.
  __saldaWorldScope?: AsyncLocalStorage<WorldKey>;
  __saldaActiveCorridor?: CorridorId;
  __saldaProfiles?: Record<string, WalletProfile>;
}
const g = globalThis as unknown as Globals;
const scope = (g.__saldaWorldScope ??= new AsyncLocalStorage<WorldKey>());
const profiles = () => (g.__saldaProfiles ??= {});

const WALLET_ID = /^[0-9a-f]{64}$/;

export function walletsDir(): string {
  return path.join(dataDir(), "wallets");
}

export function walletDir(wallet: string): string {
  if (!WALLET_ID.test(wallet)) throw new Error("Bad wallet id");
  return path.join(walletsDir(), wallet);
}

function settingsFile(): string {
  return path.join(dataDir(), "salda-settings.json");
}

function profileFile(wallet: string): string {
  return path.join(walletDir(wallet), "profile.json");
}

/** A guest wallet's profile, created on first use. */
export function walletProfile(wallet: string): WalletProfile {
  const cached = profiles()[wallet];
  if (cached) return cached;
  let profile: WalletProfile | undefined;
  try {
    const parsed = JSON.parse(fs.readFileSync(profileFile(wallet), "utf8")) as WalletProfile;
    if (parsed?.publicId) profile = { ...parsed, corridor: corridorIdOf(parsed.corridor) };
  } catch {
    // New wallet.
  }
  if (!profile) {
    profile = { publicId: randomBytes(8).toString("hex"), corridor: DEFAULT_CORRIDOR, createdAt: new Date().toISOString() };
    saveProfile(wallet, profile);
  }
  profiles()[wallet] = profile;
  return profile;
}

function saveProfile(wallet: string, profile: WalletProfile): void {
  fs.mkdirSync(walletDir(wallet), { recursive: true });
  fs.writeFileSync(profileFile(wallet), JSON.stringify(profile, null, 2));
  profiles()[wallet] = profile;
}

/** Every guest wallet that exists on disk. */
export function listWallets(): string[] {
  try {
    return fs.readdirSync(walletsDir()).filter((name) => WALLET_ID.test(name));
  } catch {
    return [];
  }
}

/** The wallet whose public id this is, or null. */
export function walletByPublicId(publicId: string): string | null {
  if (!/^[0-9a-f]{16}$/.test(publicId)) return null;
  for (const wallet of listWallets()) {
    if (walletProfile(wallet).publicId === publicId) return wallet;
  }
  return null;
}

function sharedActiveCorridor(): CorridorId {
  if (g.__saldaActiveCorridor) return g.__saldaActiveCorridor;
  let id: CorridorId = DEFAULT_CORRIDOR;
  try {
    id = corridorIdOf((JSON.parse(fs.readFileSync(settingsFile(), "utf8")) as { corridor?: unknown }).corridor);
  } catch {
    // No settings yet: the default corridor.
  }
  g.__saldaActiveCorridor = id;
  return id;
}

/** The corridor a wallet's app is showing (the shared setting when wallet is null). */
export function activeCorridorOf(wallet: string | null): CorridorId {
  return wallet ? walletProfile(wallet).corridor : sharedActiveCorridor();
}

/** The corridor the current wallet's app is showing. */
export function activeCorridor(): CorridorId {
  return activeCorridorOf(currentWallet());
}

export function setActiveCorridor(id: unknown): CorridorId {
  if (!isCorridorId(id)) throw new Error("Unknown corridor");
  const wallet = currentWallet();
  if (wallet) {
    saveProfile(wallet, { ...walletProfile(wallet), corridor: id });
    return id;
  }
  g.__saldaActiveCorridor = id;
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify({ corridor: id }));
  return id;
}

/** The guest wallet the current request or background job is working for, or null. */
export function currentWallet(): string | null {
  return scope.getStore()?.wallet ?? null;
}

/** The world the current request or background job is working in. */
export function currentWorld(): WorldKey {
  return scope.getStore() ?? { corridor: sharedActiveCorridor(), wallet: null };
}

/** The corridor of the current world. */
export function currentCorridor(): CorridorId {
  return currentWorld().corridor;
}

/**
 * Run `fn` inside a world. A bare corridor keeps the current wallet: it is the
 * same visitor's other corridor.
 */
export function runInWorld<T>(key: CorridorId | WorldKey, fn: () => T): T {
  const world = typeof key === "string" ? { corridor: key, wallet: currentWallet() } : key;
  return scope.run(world, fn);
}

/** Run `fn` for a guest wallet (or the shared data when null), in the corridor its app is showing. */
export function runAsWallet<T>(wallet: string | null, fn: () => T): T {
  return scope.run({ corridor: activeCorridorOf(wallet), wallet }, fn);
}
