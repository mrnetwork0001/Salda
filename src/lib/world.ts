// Which corridor "world" the current work belongs to.
//
// Each corridor is its own demo world with its own data file, cast, circle and
// (in simulated mode) its own simulated channels, so receipts, jobs and circle
// members never mix between Europe → Nigeria and Malaysia → Indonesia.
//
//  - The active corridor is what the sender's app shows. It is stored in
//    data/salda-settings.json (single-user demo) and switched from the app.
//  - Public links (vendor, checker, request, receipt) belong to the world they
//    were made in, whichever one is active: their routes look the link up and
//    run inside that world with `runInWorld`.
//
// Server only.

import fs from "fs";
import os from "os";
import path from "path";
import { AsyncLocalStorage } from "async_hooks";
import { corridorIdOf, DEFAULT_CORRIDOR, isCorridorId, type CorridorId } from "./corridors";

export function dataDir(): string {
  if (process.env.SALDA_DATA_DIR) return process.env.SALDA_DATA_DIR;
  // Serverless hosts only allow writes under the temp directory.
  if (process.env.VERCEL) return path.join(os.tmpdir(), "salda");
  return path.join(process.cwd(), "data");
}

interface Globals {
  // One instance for the whole process: Next.js may load this module more than once in development.
  __saldaWorldScope?: AsyncLocalStorage<CorridorId>;
  __saldaActiveCorridor?: CorridorId;
}
const g = globalThis as unknown as Globals;
const scope = (g.__saldaWorldScope ??= new AsyncLocalStorage<CorridorId>());

function settingsFile(): string {
  return path.join(dataDir(), "salda-settings.json");
}

/** The corridor the sender's app is showing. */
export function activeCorridor(): CorridorId {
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

export function setActiveCorridor(id: unknown): CorridorId {
  if (!isCorridorId(id)) throw new Error("Unknown corridor");
  g.__saldaActiveCorridor = id;
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify({ corridor: id }));
  return id;
}

/** The world the current request or background job is working in. */
export function currentCorridor(): CorridorId {
  return scope.getStore() ?? activeCorridor();
}

/** Run `fn` inside a corridor's world, whatever corridor the app is showing. */
export function runInWorld<T>(id: CorridorId, fn: () => T): T {
  return scope.run(id, fn);
}
