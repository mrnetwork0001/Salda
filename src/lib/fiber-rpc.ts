// Minimal JSON-RPC 2.0 transport for a Fiber Network Node (fnn).
// Field names follow the fnn RPC reference (crates/fiber-lib/src/rpc/README.md).

import type { Script } from "./types";

export class FiberRpcError extends Error {
  constructor(
    message: string,
    readonly code?: number,
    readonly data?: unknown
  ) {
    super(message);
  }
}

export interface RpcExchange<T> {
  request: { jsonrpc: "2.0"; id: number; method: string; params: unknown[] };
  result: T;
}

let nextId = 1;

export function buildRequest(method: string, params: object) {
  return { jsonrpc: "2.0" as const, id: nextId++, method, params: [params] };
}

export async function httpRpc<T>(
  url: string,
  request: ReturnType<typeof buildRequest>,
  token?: string
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(request),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new FiberRpcError(`Cannot reach Fiber node at ${url} (${reason})`);
  }
  if (!res.ok) throw new FiberRpcError(`Fiber node returned HTTP ${res.status} ${res.statusText}`);
  const payload = (await res.json()) as {
    result?: T;
    error?: { code: number; message: string; data?: unknown };
  };
  if (payload.error) {
    const detail = payload.error.data ? ` — ${JSON.stringify(payload.error.data)}` : "";
    throw new FiberRpcError(`${payload.error.message}${detail}`, payload.error.code, payload.error.data);
  }
  return payload.result as T;
}

// ---------- Result shapes we rely on ----------

export interface NodeInfoResult {
  version: string;
  commit_hash?: string;
  pubkey?: string;
  /** Older fnn releases call the identity `node_id`. */
  node_id?: string;
  node_name?: string | null;
  addresses?: string[];
  channel_count?: string | number;
  peers_count?: string | number;
}

export interface ChannelResult {
  channel_id: string;
  is_public?: boolean;
  /** Hex of the serialized outpoint, or an object, depending on the fnn release. */
  channel_outpoint?: string | { tx_hash: string; index: string } | null;
  pubkey?: string;
  peer_id?: string;
  funding_udt_type_script?: Script | null;
  state: unknown;
  local_balance: string;
  offered_tlc_balance?: string;
  remote_balance: string;
  received_tlc_balance?: string;
  enabled?: boolean;
  tlc_fee_proportional_millionths?: string;
}

export interface NewInvoiceParams {
  amount: string;
  currency: "Fibb" | "Fibt" | "Fibd";
  description?: string;
  /** Seconds the invoice can be paid for, hex encoded. */
  expiry?: string;
  /** Milliseconds, hex encoded. Fiber accepts 16 hours to 14 days. */
  final_expiry_delta?: string;
  /** Mutually exclusive with payment_hash. */
  payment_preimage?: string;
  /** Passing only the hash creates a hold invoice. */
  payment_hash?: string;
  hash_algorithm?: "ckb_hash" | "sha256";
  udt_type_script?: Script;
}

export interface NewInvoiceResult {
  invoice_address: string;
  invoice?: unknown;
}

export type InvoiceStatus = "Open" | "Cancelled" | "Expired" | "Received" | "Paid";

export interface GetInvoiceResult {
  invoice_address: string;
  status: InvoiceStatus;
}

export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

export interface PaymentResult {
  payment_hash: string;
  payment_preimage?: string | null;
  status: PaymentStatus;
  created_at?: string;
  last_updated_at?: string;
  failed_error?: string | null;
  fee: string;
}

/** The on-chain funding transaction hash behind a channel, if it has one. */
export function fundingTxHash(outpoint: ChannelResult["channel_outpoint"]): string | undefined {
  if (!outpoint) return undefined;
  if (typeof outpoint === "object") return outpoint.tx_hash;
  const hex = outpoint.startsWith("0x") ? outpoint.slice(2) : outpoint;
  return hex.length >= 64 ? "0x" + hex.slice(0, 64) : undefined;
}

export function isChannelReady(state: unknown): boolean {
  return JSON.stringify(state ?? "").toUpperCase().replace(/_/g, "").includes("CHANNELREADY");
}

export function channelStateName(state: unknown): string {
  if (typeof state === "string") return state;
  if (state && typeof state === "object" && "state_name" in state) {
    return String((state as { state_name: unknown }).state_name);
  }
  return JSON.stringify(state);
}
