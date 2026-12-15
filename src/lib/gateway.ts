// Single entry point for every Fiber RPC call. Routes to the real node over
// HTTP in live mode or to the in-process simulator in sim mode, and records
// the exact request and response for the Inspector.

import { AsyncLocalStorage } from "async_hooks";
import { getDb, newId, saveDb } from "./db";
import { buildRequest, httpRpc, isChannelReady } from "./fiber-rpc";
import type { ChannelResult } from "./fiber-rpc";
import { fromHex, getAsset, getMode, toHex } from "./money";
import { freshSimState, simDelayMs, simRpc } from "./sim-network";
import type { ActionTrace, BalanceSnapshot, NodeKey } from "./types";

const actionContext = new AsyncLocalStorage<{ actionId: string }>();

function nodeEndpoint(node: NodeKey): { url: string; token?: string } | null {
  switch (node) {
    case "milan":
      return {
        url: process.env.FIBER_SENDER_RPC_URL || "http://127.0.0.1:8227",
        token: process.env.FIBER_SENDER_RPC_TOKEN,
      };
    case "lagos":
      return {
        url: process.env.FIBER_RECEIVER_RPC_URL || "http://127.0.0.1:8247",
        token: process.env.FIBER_RECEIVER_RPC_TOKEN,
      };
    case "hub":
      return process.env.FIBER_HUB_RPC_URL
        ? { url: process.env.FIBER_HUB_RPC_URL, token: process.env.FIBER_HUB_RPC_TOKEN }
        : null;
    case "chinedu":
      return process.env.FIBER_BUILDER_RPC_URL
        ? { url: process.env.FIBER_BUILDER_RPC_URL, token: process.env.FIBER_BUILDER_RPC_TOKEN }
        : null;
  }
}

/**
 * The node a builder's protected payments are locked on: the builder's own node
 * in live mode when one runs (FIBER_BUILDER_RPC_URL), so the builder's own node
 * holds the money and is the one that refuses an early claim; otherwise the
 * recipient node stands in for it.
 */
export function builderNode(): NodeKey {
  return getMode() === "live" && nodeEndpoint("chinedu") ? "chinedu" : "lagos";
}

/** Whether a routing hub sits between the two nodes in the current setup. */
export function hasHub(): boolean {
  return getMode() === "sim" || nodeEndpoint("hub") !== null;
}

/**
 * Keep unsettled secrets and oversized payloads out of the stored log, which is
 * saved to disk and served to the Inspector. A release key passed to
 * settle_invoice is masked too: if the node failed for any reason (timeout, lost
 * response), the key would otherwise sit in the log while the money is still
 * held. Once the payment completes, the key is on the receipt anyway.
 */
function forLog(method: string, request: ReturnType<typeof buildRequest>, opts: RpcOptions) {
  const params = { ...(request.params[0] as Record<string, unknown>) };
  if (method === "new_invoice" && params.payment_preimage) {
    params.payment_preimage = "(hidden until the payment settles)";
  }
  if (method === "settle_invoice" && params.payment_preimage && !opts.showPreimage) {
    params.payment_preimage = "(hidden here; shown on the receipt once the payment completes)";
  }
  return { ...request, params: [params] };
}

function compact(value: unknown): unknown {
  const text = JSON.stringify(value);
  if (text === undefined || text.length <= 6000) return value;
  return { truncated: true, bytes: text.length, preview: text.slice(0, 1500) };
}

interface RpcOptions {
  /** Skip the Inspector log. Used for background balance refreshes and poll loops. */
  silent?: boolean;
  note?: string;
  /**
   * Log settle_invoice's preimage as sent. Only for a value that can never
   * release money, such as the early-claim demo's random guess.
   */
  showPreimage?: boolean;
}

export async function rpc<T>(
  node: NodeKey,
  method: string,
  params: object = {},
  opts: RpcOptions = {}
): Promise<T> {
  const mode = getMode();
  const request = buildRequest(method, params);
  const started = performance.now();
  let result: T | undefined;
  let error: Error | undefined;

  try {
    if (mode === "sim") {
      const db = getDb();
      db.sim ??= freshSimState();
      await new Promise((r) => setTimeout(r, simDelayMs(method)));
      result = simRpc(db.sim, node, method, params as Record<string, unknown>) as T;
    } else {
      const endpoint = nodeEndpoint(node);
      if (!endpoint) throw new Error(`No RPC URL configured for the ${node} node`);
      result = await httpRpc<T>(endpoint.url, request, endpoint.token);
    }
  } catch (err) {
    error = err instanceof Error ? err : new Error(String(err));
  }

  if (!opts.silent) {
    getDb().rpcLog.unshift({
      id: newId("rpc"),
      actionId: actionContext.getStore()?.actionId,
      ts: new Date().toISOString(),
      node,
      mode,
      method,
      request: forLog(method, request, opts),
      response: error ? undefined : compact(result),
      error: error?.message,
      ms: Math.round((performance.now() - started) * 10) / 10,
      note: opts.note,
    });
  }

  if (error) throw error;
  return result as T;
}

function sameScript(a: ChannelResult["funding_udt_type_script"], b: typeof a): boolean {
  if (!a || !b) return !a && !b;
  return a.code_hash === b.code_hash && a.hash_type === b.hash_type && a.args === b.args;
}

/** Ready channels on a node that carry the configured asset. */
export async function assetChannels(node: NodeKey, opts: RpcOptions = {}): Promise<ChannelResult[]> {
  const asset = getAsset();
  const { channels } = await rpc<{ channels: ChannelResult[] }>(node, "list_channels", {}, opts);
  return channels.filter(
    (c) => isChannelReady(c.state) && sameScript(c.funding_udt_type_script ?? null, asset.udtTypeScript ?? null)
  );
}

/**
 * Read both ends of the corridor from list_channels.
 * Funds offered in a pending TLC still count in local_balance, so what the
 * sender can spend is local_balance minus offered_tlc_balance.
 */
export async function readBalance(opts: RpcOptions = {}): Promise<BalanceSnapshot> {
  const [milan, lagos] = await Promise.all([assetChannels("milan", opts), assetChannels("lagos", opts)]);
  const sum = (list: ChannelResult[], field: "local_balance" | "offered_tlc_balance") =>
    list.reduce((total, c) => total + fromHex(c[field]), 0n);
  const local = sum(milan, "local_balance");
  const locked = sum(milan, "offered_tlc_balance");
  return {
    local: toHex(local),
    locked: toHex(locked),
    available: toHex(local - locked),
    receiverLocal: toHex(sum(lagos, "local_balance")),
  };
}

/**
 * The Inspector trace of the action currently running, if any. Lets an action
 * refine its title once it knows the outcome (e.g. "… · refused").
 */
export function currentAction(): ActionTrace | undefined {
  const id = actionContext.getStore()?.actionId;
  return id ? getDb().actions.find((a) => a.id === id) : undefined;
}

/**
 * Wrap a user-visible action so the Inspector can show the channel balance
 * before and after it, alongside every RPC call it made.
 */
export async function withAction<T>(title: string, fn: () => Promise<T>): Promise<T> {
  const db = getDb();
  const action: ActionTrace = { id: newId("act"), title, ts: new Date().toISOString(), mode: getMode() };
  db.actions.unshift(action);
  return actionContext.run({ actionId: action.id }, async () => {
    try {
      action.before = await readBalance({ note: "balance before" });
      const result = await fn();
      action.ok = true;
      return result;
    } catch (err) {
      action.ok = false;
      action.error = err instanceof Error ? err.message : String(err);
      throw err;
    } finally {
      try {
        action.after = await readBalance({ note: "balance after" });
      } catch {
        // The node may be unreachable; the action error already says so.
      }
      saveDb();
    }
  });
}

/** Poll until `check` returns a value, logging only the final call. */
export async function pollUntil<T>(
  node: NodeKey,
  method: string,
  params: object,
  check: (result: T) => boolean,
  what: string,
  timeoutMs = 20_000
): Promise<{ result: T; elapsedMs: number }> {
  const started = Date.now();
  const startedPrecise = performance.now();
  let attempts = 0;
  for (;;) {
    attempts++;
    const result = await rpc<T>(node, method, params, { silent: true });
    if (check(result)) {
      const elapsedMs = performance.now() - startedPrecise;
      // Repeat the call once, logged, so the Inspector shows the confirming response.
      await rpc<T>(node, method, params, { note: `confirmed after ${attempts} poll${attempts === 1 ? "" : "s"}` });
      return { result, elapsedMs };
    }
    if (Date.now() - started > timeoutMs) {
      throw new Error(`Timed out waiting for ${what}`);
    }
    await new Promise((r) => setTimeout(r, attempts < 40 ? 15 : 150));
  }
}
