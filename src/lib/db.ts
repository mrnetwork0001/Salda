// JSON-file persistence so payments, protected jobs and circles survive
// restarts. One file per mode keeps simulated and live history apart.

import fs from "fs";
import os from "os";
import path from "path";
import { getMode } from "./money";
import type { SimState } from "./sim-network";
import type { ActionTrace, Circle, Drip, Project, Receipt, RpcLogEntry } from "./types";

export interface Db {
  version: 1;
  receipts: Receipt[];
  projects: Project[];
  drips: Drip[];
  circle: Circle;
  /** Preimages for hold invoices. Server-side only: never sent to a browser until settled. */
  secrets: Record<string, string>;
  actions: ActionTrace[];
  rpcLog: RpcLogEntry[];
  sim?: SimState;
}

export function dataDir(): string {
  if (process.env.SALDA_DATA_DIR) return process.env.SALDA_DATA_DIR;
  // Serverless hosts only allow writes under the temp directory.
  if (process.env.VERCEL) return path.join(os.tmpdir(), "salda");
  return path.join(process.cwd(), "data");
}

function dbFile(): string {
  return path.join(dataDir(), `salda-${getMode()}.json`);
}

export function seedCircle(): Circle {
  return {
    id: "circle-1",
    name: "Milan ↔ Lagos Family Circle",
    contributionEur: 25,
    members: [
      { id: "m1", name: "You", city: "Milan" },
      { id: "m2", name: "Tunde A.", city: "Rome" },
      { id: "m3", name: "Damilola K.", city: "Berlin" },
      { id: "m4", name: "Amaka O.", city: "Lagos" },
    ],
    round: 1,
    recipientId: "m4",
    status: "IDLE",
    locks: [],
    history: [],
  };
}

function emptyDb(): Db {
  return {
    version: 1,
    receipts: [],
    projects: [],
    drips: [],
    circle: seedCircle(),
    secrets: {},
    actions: [],
    rpcLog: [],
  };
}

interface Globals {
  __saldaDb?: { file: string; db: Db };
  __saldaLock?: Promise<unknown>;
}
const g = globalThis as unknown as Globals;

export function getDb(): Db {
  const file = dbFile();
  if (g.__saldaDb?.file === file) return g.__saldaDb.db;
  let db = emptyDb();
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Db;
    if (parsed.version === 1) db = { ...db, ...parsed };
  } catch {
    // First run, or an unreadable file: start clean.
  }
  g.__saldaDb = { file, db };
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

export function resetDb(): void {
  g.__saldaDb = { file: dbFile(), db: emptyDb() };
  fs.rmSync(path.join(dataDir(), "proofs"), { recursive: true, force: true });
  saveDb();
}

/** Run state-changing work one at a time so concurrent requests cannot interleave. */
export function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = (g.__saldaLock ?? Promise.resolve()).then(fn, fn);
  g.__saldaLock = run.catch(() => undefined);
  return run;
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}
