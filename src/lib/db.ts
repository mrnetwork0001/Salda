// JSON-file persistence so payments, protected jobs and circles survive
// restarts. One file per mode keeps simulated and live history apart, and one
// file per corridor keeps each corridor's demo world (its cast, circle, jobs
// and receipts) apart:
//
//   data/salda-sim.json         Europe → Nigeria (the original file, unchanged)
//   data/salda-sim-my-id.json   Malaysia → Indonesia
//
// Each guest wallet has the same files of its own under data/wallets/<wallet>/.
// getDb() returns the world of the current request (see world.ts).

import fs from "fs";
import path from "path";
import { CORRIDOR_IDS, DEFAULT_CORRIDOR, getCorridor, round6, type CorridorId } from "./corridors";
import { getMode } from "./money";
import type { SimState } from "./sim-network";
import type { ActionTrace, Circle, Delivery, DeliveryRequest, Drip, PaymentRequest, Project, Receipt, RpcLogEntry } from "./types";
import { currentCorridor, currentWorld, dataDir, listWallets, runInWorld, walletDir, worldId, type WorldKey } from "./world";

export { dataDir };

/** A send the sender's own wallet is about to pay: the invoice Salda made, and what it is for. */
export interface OwnSend {
  id: string;
  paymentHash: string;
  /** The invoice's preimage, kept here until the payment settles. Never sent to a browser before then. */
  preimage: string;
  invoice: string;
  amountEur: number;
  title: string;
  counterparty: string;
  deliver: DeliveryRequest | null;
  createdAt: string;
}

export interface Db {
  version: 1;
  receipts: Receipt[];
  projects: Project[];
  drips: Drip[];
  circle: Circle;
  /** Payment requests from family. Missing in older data files; getDb defaults it to []. */
  requests: PaymentRequest[];
  /** Airtime, electricity and bank deliveries that follow payments. Missing in older files. */
  deliveries?: Delivery[];
  /** Preimages for hold invoices. Server-side only: never sent to a browser until settled. */
  secrets: Record<string, string>;
  /** Every payment hash a sender's device has locked with. Missing in older files. */
  usedHashes?: string[];
  /** Sends from the sender's own wallet waiting to be paid (see own-sends.ts). Server-side only. */
  ownSends?: OwnSend[];
  actions: ActionTrace[];
  rpcLog: RpcLogEntry[];
  sim?: SimState;
}

function dbFile(world: WorldKey = currentWorld()): string {
  const suffix = world.corridor === DEFAULT_CORRIDOR ? "" : `-${world.corridor}`;
  const dir = world.wallet ? walletDir(world.wallet) : dataDir();
  return path.join(dir, `salda-${getMode()}${suffix}.json`);
}

/** A fresh savings circle for a corridor's cast. */
export function seedCircle(corridor: CorridorId = currentCorridor()): Circle {
  const c = getCorridor(corridor);
  return {
    id: "circle-1",
    name: c.circle.groupName,
    contributionEur: round6(c.circle.contribution / c.sender.perEur),
    members: c.circle.members.map((m) => ({ ...m })),
    round: 1,
    recipientId: "m4",
    status: "IDLE",
    locks: [],
    history: [],
  };
}

function emptyDb(corridor: CorridorId): Db {
  return {
    version: 1,
    receipts: [],
    projects: [],
    drips: [],
    circle: seedCircle(corridor),
    requests: [],
    secrets: {},
    actions: [],
    rpcLog: [],
  };
}

interface Globals {
  /** Loaded worlds, by file path. */
  __saldaWorlds?: Record<string, Db>;
  /** The single-world cache used before corridors existed; adopted once so no in-memory state is lost. */
  __saldaDb?: { file: string; db: Db };
  __saldaLock?: Promise<unknown>;
}
const g = globalThis as unknown as Globals;

function worlds(): Record<string, Db> {
  if (!g.__saldaWorlds) {
    g.__saldaWorlds = {};
    if (g.__saldaDb) g.__saldaWorlds[g.__saldaDb.file] = g.__saldaDb.db;
  }
  return g.__saldaWorlds;
}

export function getDb(): Db {
  const corridor = currentCorridor();
  const file = dbFile();
  const loaded = worlds()[file];
  if (loaded) return loaded;
  let db = emptyDb(corridor);
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Db;
    if (parsed.version === 1) db = { ...db, ...parsed };
  } catch {
    // First run, or an unreadable file: start clean.
  }
  worlds()[file] = db;
  return db;
}

export function saveDb(): void {
  const db = getDb();
  db.actions = db.actions.slice(0, 60);
  db.rpcLog = db.rpcLog.slice(0, 240);
  const file = dbFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, file);
}

/** Start the current corridor's world afresh. Other corridors are untouched. */
export function resetDb(): void {
  const old = getDb();
  // Remove only this world's proof photos; the folder is shared between corridors.
  for (const p of old.projects) {
    for (const m of p.milestones) {
      if (m.proof?.photo) fs.rmSync(path.join(dataDir(), "proofs", m.proof.photo), { force: true });
    }
  }
  worlds()[dbFile()] = emptyDb(currentCorridor());
  saveDb();
}

/** Every world that exists, in memory or on disk: the shared ones and every guest wallet's. */
export function worldsInUse(): WorldKey[] {
  const keys: WorldKey[] = [];
  for (const wallet of [null, ...listWallets()]) {
    for (const corridor of CORRIDOR_IDS) {
      const key = { corridor, wallet };
      const file = dbFile(key);
      if (worlds()[file] || fs.existsSync(file)) keys.push(key);
    }
  }
  return keys;
}

/**
 * The world that holds something (a link token, a receipt id), the current one
 * first. Null when no world has it.
 */
export function findWorld(has: (db: Db) => boolean): WorldKey | null {
  const first = currentWorld();
  const rest = worldsInUse().filter((w) => worldId(w) !== worldId(first));
  for (const key of [first, ...rest]) {
    if (runInWorld(key, () => has(getDb()))) return key;
  }
  return null;
}

/** Run state-changing work one at a time so concurrent requests cannot interleave. */
export function withLock<T>(fn: () => Promise<T>): Promise<T> {
  // Queued work runs in the world it was queued from, even if the app switches corridor meanwhile.
  const world = currentWorld();
  const inWorld = () => runInWorld(world, fn);
  const run = (g.__saldaLock ?? Promise.resolve()).then(inWorld, inWorld);
  g.__saldaLock = run.catch(() => undefined);
  return run;
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

// ---------- Which world a public link belongs to ----------
// Links keep working after the app switches corridor: each route runs in the
// world that holds the link's token or id (the active one when none does).

export function worldOfVendor(token: string): WorldKey {
  return findWorld((db) => db.projects.some((p) => p.vendorToken === token)) ?? currentWorld();
}

export function worldOfChecker(token: string): WorldKey {
  return (token && findWorld((db) => db.projects.some((p) => p.checker?.token === token))) || currentWorld();
}

export function worldOfRequest(id: string): WorldKey {
  return findWorld((db) => (db.requests ?? []).some((r) => r.id === id)) ?? currentWorld();
}

export function worldOfReceipt(id: string): WorldKey {
  return findWorld((db) => db.receipts.some((r) => r.id === id)) ?? currentWorld();
}
