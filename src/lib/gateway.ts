// Single entry point for every Fiber RPC call. Routes to the real node over
// HTTP in live mode or to the in-process simulator in sim mode, and records
// the exact request and response for the Inspector.

import { AsyncLocalStorage } from "async_hooks";
import { readFileSync } from "fs";
import { getDb, newId, saveDb } from "./db";
import { FiberRpcError, buildRequest, httpRpc, isChannelReady } from "./fiber-rpc";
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
    case "lsp":
      return process.env.FIBER_LSP_RPC_URL ? { url: process.env.FIBER_LSP_RPC_URL, token: lspOperatorToken() } : null;
  }
}

/**
 * The LSP's operator token: it registers senders and reads the LSP's own state.
 * Kept in a file outside the repo (FIBER_LSP_TOKEN_FILE) or in FIBER_LSP_RPC_TOKEN.
 * It never leaves the server: senders get a tenant token of their own.
 */
function lspOperatorToken(): string | undefined {
  if (process.env.FIBER_LSP_RPC_TOKEN) return process.env.FIBER_LSP_RPC_TOKEN.trim();
  const file = process.env.FIBER_LSP_TOKEN_FILE;
  if (!file) return undefined;
  try {
    return readFileSync(file, "utf8").trim();
  } catch {
    return undefined;
  }
}

/** Whether a hosted LSP is configured, so senders can pay from a wallet of their own. */
export function hasLsp(): boolean {
  return getMode() === "live" && nodeEndpoint("lsp") !== null;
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

/** Tokens in a response (a sender's new tenant token) never reach the stored log. */
function responseForLog(method: string, result: unknown): unknown {
  if (method === "lsp_register_tenant" && result && typeof result === "object") {
    return { ...(result as Record<string, unknown>), access_token: "(sent to the sender's browser only)" };
  }
  return result;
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
      response: error ? undefined : compact(responseForLog(method, result)),
      error: error && (error instanceof FiberRpcError && error.code != null ? `${error.message} (code ${error.code})` : error.message),
      ms: Math.round((performance.now() - started) * 10) / 10,
      note: opts.note,
    });
  }

  if (error) throw error;
  return result as T;
}

/**
 * Methods a sender's browser may call on the LSP through Salda, with its own
 * tenant token. The LSP checks the token's rights too; this list only keeps
 * the relay to what the channel SDK uses.
 */
const TENANT_METHODS = new Set([
  "open_channel_with_external_funding",
  "submit_signed_funding_tx",
  "get_channel_signing_status",
  "submit_channel_signature",
  "list_channels",
  "shutdown_channel",
  "send_payment",
  "get_payment",
  "list_payments",
  "new_invoice",
  "get_invoice",
  "settle_invoice",
  "cancel_invoice",
  "subscribe",
  "unsubscribe",
]);
/** Calls that change something; reads and the SDK's polling stay out of the Inspector. */
const TENANT_WRITES = new Set([
  "open_channel_with_external_funding",
  "submit_signed_funding_tx",
  "submit_channel_signature",
  "shutdown_channel",
  "send_payment",
  "new_invoice",
  "settle_invoice",
  "cancel_invoice",
]);

export class RelayRefused extends Error {}

/**
 * Pass one JSON-RPC call from a sender's browser to the LSP unchanged, with the
 * sender's own tenant token (never the operator token). Writes are logged for
 * the Inspector; the reply goes back as the node sent it, so the SDK can check
 * its id and its signatures.
 */
export async function relayTenant(
  body: { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown },
  tenantToken: string
): Promise<{ status: number; payload: unknown; logged: boolean }> {
  const endpoint = getMode() === "live" ? nodeEndpoint("lsp") : null;
  if (!endpoint) throw new RelayRefused("This Salda has no LSP for your own wallet.");
  const method = typeof body.method === "string" ? body.method : "";
  if (body.jsonrpc !== "2.0" || !TENANT_METHODS.has(method) || !Array.isArray(body.params)) {
    throw new RelayRefused(`Salda does not relay ${method || "this call"} to the LSP.`);
  }
  const started = performance.now();
  let status = 502;
  let payload: unknown;
  let error: string | undefined;
  try {
    const res = await fetch(endpoint.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tenantToken}` },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      // Opening a channel waits for the LSP to build the funding transaction (20-30 s on testnet).
      signal: AbortSignal.timeout(85_000),
    });
    status = res.status;
    payload = await res.json().catch(() => ({ jsonrpc: "2.0", id: body.id, error: { code: -32603, message: "Bad reply" } }));
    const rpcError = (payload as { error?: { message?: string } })?.error;
    if (rpcError) error = String(rpcError.message ?? "error").replaceAll(tenantToken, "[REDACTED]");
  } catch (err) {
    error = `Cannot reach the LSP (${err instanceof Error ? err.message : String(err)})`;
    payload = { jsonrpc: "2.0", id: body.id, error: { code: -32603, message: error } };
  }
  payload = dropRemovedTlcs(method, await settleFailedView(method, body.params, payload));
  const logged = TENANT_WRITES.has(method);
  if (logged) {
    getDb().rpcLog.unshift({
      id: newId("rpc"),
      actionId: actionContext.getStore()?.actionId,
      ts: new Date().toISOString(),
      node: "lsp",
      mode: "live",
      method,
      request: compact({ jsonrpc: "2.0", id: body.id, method, params: body.params }),
      response: error ? undefined : compact((payload as { result?: unknown })?.result),
      error,
      ms: Math.round((performance.now() - started) * 10) / 10,
      note: "from your own wallet, signed in your browser",
    });
  }
  return { status, payload, logged };
}

/**
 * One correction to the LSP's reply, for fnn v0.11.0-rc1. When a sender's
 * payment fails further down the route (a protected stage is refunded: the
 * builder's node cancels the hold invoice), the LSP asks the sender's browser to
 * sign the update that returns the money, but its tenant view of the payment
 * still says Inflight until that update is signed, and the SDK only signs a
 * returned payment once it has seen it fail. Neither moves.
 *
 * The LSP's own record of the same payment is already final, so when that says
 * Failed, the sender is told Failed. This can only ever let money come back to
 * the sender: a failed payment carries no preimage, so it can never authorise
 * money leaving their channel.
 */
async function settleFailedView(method: string, params: unknown, payload: unknown): Promise<unknown> {
  if (method !== "get_payment") return payload;
  const reply = payload as { result?: { status?: string; payment_hash?: string; failed_error?: string | null } };
  const tenantView = reply?.result;
  if (!tenantView || (tenantView.status !== "Inflight" && tenantView.status !== "Created")) return payload;
  const hash = (Array.isArray(params) ? (params[0] as { payment_hash?: unknown }) : undefined)?.payment_hash;
  if (typeof hash !== "string" || hash !== tenantView.payment_hash) return payload;
  try {
    const own = await rpc<{ status?: string; failed_error?: string | null; payment_preimage?: string | null }>(
      "lsp",
      "get_payment",
      { payment_hash: hash },
      { silent: true }
    );
    if (own.status !== "Failed" || own.payment_preimage) return payload;
    return {
      ...reply,
      result: { ...tenantView, status: "Failed", failed_error: tenantView.failed_error ?? own.failed_error ?? "Failed further down the route" },
    };
  } catch {
    return payload;
  }
}

/**
 * A second rc1 correction. After a payment is removed from a sender's channel,
 * fnn keeps listing it under pending_tlcs with the status RemoveAckConfirmed
 * (fully removed and acknowledged on both sides; fnn no longer counts it in
 * offered or received balances) until the channel's next update. The SDK only
 * marks the payment finished once no TLC is pending, and starts no new payment
 * before that, so the channel would never update again. Entries in that final
 * state are dropped from the sender's channel list; nothing else changes.
 */
function dropRemovedTlcs(method: string, payload: unknown): unknown {
  if (method !== "list_channels") return payload;
  const reply = payload as { result?: { channels?: { pending_tlcs?: { status?: Record<string, string> }[] }[] } };
  const channels = reply?.result?.channels;
  if (!Array.isArray(channels)) return payload;
  const removed = (t: { status?: Record<string, string> }) =>
    !!t?.status && Object.values(t.status).every((v) => v === "RemoveAckConfirmed");
  return {
    ...reply,
    result: {
      ...reply.result,
      channels: channels.map((c) =>
        Array.isArray(c.pending_tlcs) ? { ...c, pending_tlcs: c.pending_tlcs.filter((t) => !removed(t)) } : c
      ),
    },
  };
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
