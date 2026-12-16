"use client";

// A wallet of the sender's own: CKB and a Fiber channel whose keys live only in
// this browser (see src/lib/lsp.ts for the server's side).
//
// - The CKB key is made here and kept in this browser's storage. It funds the
//   channel and signs the funding transaction's inputs; Salda never sees it.
// - The channel's identity and signing keys belong to fiber-lsp-sdk, kept in
//   IndexedDB under AES-GCM. Every channel update is signed here, so neither
//   Salda nor the LSP can move this money on its own.
// - Chain facts the SDK relies on (funding, refunds) are read straight from a
//   public CKB testnet node, not through Salda.
//
// The SDK is loaded as plain ES modules from /vendor (scripts/vendor-lsp-sdk.mjs).

import { ccc } from "@ckb-ccc/core";
import { JsonRpcTransformers } from "@ckb-ccc/core/advanced";
import type {
  CellDep as SdkCellDep,
  ChainProvider,
  ChannelInfo,
  ConfirmationRequest,
  FiberLspClient,
  FiberLspConfig,
  FundingTerms,
  FundingWallet,
  OutPoint,
  PaymentInfo,
  Script as SdkScript,
  Transaction,
  fiberlsp as FiberLspManager,
} from "fiber-lsp-sdk";
import type * as SdkModule from "fiber-lsp-sdk";
import { deviceHeaders } from "./device-key";

export type { ChannelInfo, FundingWallet, PaymentInfo };

export const CKB = 100_000_000n;

/** What GET /api/lsp returns when the LSP is up (src/lib/lsp.ts OwnWalletConfig). */
export interface OwnWalletConfig {
  enabled: true;
  nodePublicKey: string;
  nodeName: string;
  network: {
    currency: "Fibt";
    fundingLock: SdkScript;
    commitmentLock: SdkScript;
    commitmentCellDeps: number;
    epochDurationMs: number;
    minimumShutdownFee: string;
    fundingCellDeps: { out_point: OutPoint; dep_type: "code" | "dep_group" }[];
  };
  wallet: {
    minFunding: string;
    remoteFunding: string;
    remoteLock: SdkScript;
    defaultLockDep: { out_point: OutPoint; dep_type: "code" | "dep_group" };
  };
  ckbRpcUrl: string;
  unitsPerEur: number;
  station: { enabled: boolean; dropCkb: number };
}
export type OwnWalletStatus = OwnWalletConfig | { enabled: false; reason: string };

const KEY_STORAGE = "salda.own.key";
const PASS_STORAGE = "salda.own.pass";
const TENANT_STORAGE = "salda.own.tenant";

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

function stored(name: string): string | null {
  try {
    return window.localStorage.getItem(name);
  } catch {
    return null;
  }
}

function store(name: string, value: string): void {
  window.localStorage.setItem(name, value);
}

/** Whether this browser already made a wallet. */
export function hasOwnKey(): boolean {
  return /^0x[0-9a-f]{64}$/.test(stored(KEY_STORAGE) ?? "");
}

/** Make this browser's CKB key, once. Throws if the browser cannot keep it. */
export function createOwnKey(): void {
  if (hasOwnKey()) return;
  store(KEY_STORAGE, "0x" + randomHex(32));
  if (!hasOwnKey()) throw new Error("This browser cannot keep a wallet key (storage is blocked).");
}

/**
 * The password for the SDK's encrypted storage. Kept beside the key, so the
 * wallet opens without typing: on testnet the encryption keeps other sites and
 * casual copies out, not someone with this browser profile.
 */
function storagePassword(): string {
  let pass = stored(PASS_STORAGE);
  if (!pass || pass.length < 32) {
    pass = randomHex(32);
    store(PASS_STORAGE, pass);
  }
  return pass;
}

let sdkPromise: Promise<typeof SdkModule> | null = null;

/** The channel SDK, loaded on first use (about 3 MB with its WASM signer). */
export function loadSdk(): Promise<typeof SdkModule> {
  const url = "/vendor/fiber-lsp-sdk/index.js";
  sdkPromise ??= import(/* webpackIgnore: true */ url) as Promise<typeof SdkModule>;
  return sdkPromise;
}

export const sameScript = (a: SdkScript | null | undefined, b: SdkScript | null | undefined): boolean =>
  !!a && !!b && a.code_hash === b.code_hash && a.hash_type === b.hash_type && a.args === b.args;

// ---------- Chain: a public CKB testnet node, independent of Salda ----------

async function ckb<T>(cfg: OwnWalletConfig, method: string, params: unknown[]): Promise<T> {
  const res = await fetch(cfg.ckbRpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new Error(`CKB ${method}: ${body.error.message}`);
  return body.result as T;
}

interface LiveCellResponse {
  status: string;
  cell?: { output: Transaction["outputs"][number]; data: { content: string } } | null;
}

/**
 * The SDK checks the channel's funding on chain on every sync, a few times per
 * payment. A committed transaction never changes, so it is kept; a "still
 * live" answer is kept for 10 seconds (a channel closed meanwhile is noticed at
 * most that much later). Without this, each payment waits on dozens of
 * sequential round trips to the public CKB node.
 */
const committedTxs = new Map<string, Transaction>();
const liveCells = new Map<string, { at: number; cell: { output: Transaction["outputs"][number]; data: `0x${string}` } }>();
const LIVE_CELL_TTL_MS = 10_000;

function chainProvider(cfg: OwnWalletConfig): ChainProvider {
  const getTransaction: ChainProvider["getTransaction"] = async (hash) => {
    const known = committedTxs.get(hash);
    if (known) return structuredClone(known);
    const result = await ckb<{ tx_status: { status: string }; transaction: Transaction | null } | null>(cfg, "get_transaction", [hash]);
    if (result?.tx_status.status !== "committed" || !result.transaction) return null;
    const { version, cell_deps, header_deps, inputs, outputs, outputs_data, witnesses } = result.transaction;
    const tx = { version, cell_deps, header_deps, inputs, outputs, outputs_data, witnesses };
    committedTxs.set(hash, tx);
    return structuredClone(tx);
  };
  return {
    getTransaction,
    async getMedianTime() {
      return (await ckb<{ median_time: `0x${string}` }>(cfg, "get_blockchain_info", [])).median_time;
    },
    async getCell(point, network) {
      const tx = await getTransaction(point.tx_hash, network);
      const index = Number(BigInt(point.index));
      const output = tx?.outputs[index];
      const data = tx?.outputs_data[index];
      return output && data !== undefined ? { output, data } : null;
    },
    async getLiveCell(point) {
      const id = `${point.tx_hash}:${point.index}`;
      const known = liveCells.get(id);
      if (known && Date.now() - known.at < LIVE_CELL_TTL_MS) return structuredClone(known.cell);
      const result = await ckb<LiveCellResponse>(cfg, "get_live_cell", [point, true]);
      if (result.status !== "live" || !result.cell) {
        liveCells.delete(id);
        return null;
      }
      const cell = { output: result.cell.output, data: result.cell.data.content as `0x${string}` };
      liveCells.set(id, { at: Date.now(), cell });
      return structuredClone(cell);
    },
  };
}

// ---------- The CKB key: address, balance, and signing the channel's funding ----------

export interface OwnKey {
  address: string;
  lock: SdkScript;
  signer: ccc.SignerCkbPrivateKey;
  client: ccc.Client;
}

export async function ownKey(cfg: OwnWalletConfig): Promise<OwnKey> {
  const key = stored(KEY_STORAGE);
  if (!key || !/^0x[0-9a-f]{64}$/.test(key)) throw new Error("This browser has no wallet yet.");
  const client = new ccc.ClientPublicTestnet({ url: cfg.ckbRpcUrl, fallbacks: [] });
  const lockOnly = (lock: ccc.Script) =>
    // Sign only this exact default-lock group: no other scripts, no public-network lookups.
    class extends ccc.SignerCkbPrivateKey {
      async getRelatedScripts() {
        return [{ script: lock, cellDeps: [] }];
      }
    };
  const plain = new ccc.SignerCkbPrivateKey(client, key);
  const address = await plain.getRecommendedAddressObj();
  const Signer = lockOnly(address.script);
  return {
    address: address.toString(),
    lock: {
      code_hash: address.script.codeHash,
      hash_type: address.script.hashType as SdkScript["hash_type"],
      args: address.script.args,
    },
    signer: new Signer(client, key),
    client,
  };
}

/** Plain CKB this wallet holds on chain, in shannons. */
export async function ownBalance(cfg: OwnWalletConfig, lock: SdkScript): Promise<bigint> {
  const result = await ckb<{ capacity: string } | null>(cfg, "get_cells_capacity", [
    {
      script: lock,
      script_type: "lock",
      script_search_mode: "exact",
      filter: { script_len_range: ["0x0", "0x1"], output_data_len_range: ["0x0", "0x1"] },
    },
  ]);
  return BigInt(result?.capacity ?? "0x0");
}

/**
 * What goes into a new channel: all of the wallet's CKB but 70, which stays as
 * change (a CKB cell needs 61) and pays the funding fee.
 */
export function channelAmount(cfg: OwnWalletConfig, balance: bigint): bigint | null {
  const amount = ((balance - 70n * CKB) / CKB) * CKB;
  return amount >= BigInt(cfg.wallet.minFunding) ? amount : null;
}

/**
 * The channel's funding terms. The built-in key uses the defaults; a connected
 * wallet passes its own lock's cell deps and a higher funding fee rate, since
 * fnn sizes the fee for a plain secp256k1 signature and larger ones (JoyID,
 * Omnilock) would otherwise leave the transaction below the network's minimum.
 */
export function fundingTerms(
  cfg: OwnWalletConfig,
  lock: SdkScript,
  amount: bigint,
  opts: { cellDeps?: SdkCellDep[]; fundingFeeRate?: bigint } = {}
): FundingTerms {
  return {
    fundingAmount: amount,
    remoteFundingAmount: BigInt(cfg.wallet.remoteFunding),
    fundingLockScript: lock,
    shutdownScript: lock,
    fundingLockScriptCellDeps: opts.cellDeps ?? [cfg.wallet.defaultLockDep],
    commitmentDelayEpoch: 1099511627777n, // EpochNumberWithFraction(1, 0, 1)
    commitmentFeeRate: 1000n,
    fundingFeeRate: opts.fundingFeeRate ?? 1000n,
    closeFeeRate: 1000n,
    maxFundingFee: CKB,
    maxWalletDebit: amount + CKB,
  };
}

const depKey = (d: SdkCellDep) => `${d.out_point.tx_hash.toLowerCase()}:${BigInt(d.out_point.index)}:${d.dep_type}`;

/** What checkFunding found: the inputs to approve, the whole fee, and which inputs are the wallet's. */
export interface CheckedFunding {
  inputs: OutPoint[];
  fee: bigint;
  walletInputs: number[];
}

/**
 * Checks the LSP's proposed funding transaction against the agreed terms using
 * the chain directly: only the wallet's (`lock`) and the LSP's plain CKB go in,
 * the cell deps are exactly the agreed ones, the channel output is the agreed
 * total under Fiber's funding lock, change returns to its owner, and the
 * wallet pays at most the amount plus 1 CKB.
 */
export async function checkFunding(
  cfg: OwnWalletConfig,
  lock: SdkScript,
  expected: FundingTerms,
  tx: Transaction,
  terms: FundingTerms
): Promise<CheckedFunding> {
  const fail = (why: string): never => {
    throw new Error(`The channel's funding was refused: ${why}`);
  };
  if (terms.fundingAmount !== expected.fundingAmount || terms.maxWalletDebit !== expected.maxWalletDebit) fail("the terms changed");
  // A resumed opening carries the terms it started with: they must name this wallet, so closing pays it back.
  if (!sameScript(terms.fundingLockScript, lock) || !sameScript(terms.shutdownScript, lock)) fail("the terms changed");
  if (terms.udtTypeScript || tx.version !== "0x0" || tx.header_deps.length || !tx.inputs.length) fail("unexpected transaction");
  if (tx.outputs.length !== tx.outputs_data.length) fail("malformed outputs");
  // Exactly the agreed dependencies, each once (for the built-in key: just the default lock's).
  const agreed = new Set((expected.fundingLockScriptCellDeps ?? []).map(depKey));
  const deps = tx.cell_deps.map(depKey);
  if (deps.length !== agreed.size || new Set(deps).size !== deps.length || deps.some((d) => !agreed.has(d))) {
    fail("unknown dependencies");
  }
  const seen = new Set<string>();
  const walletInputs: number[] = [];
  let total = 0n;
  let mine = 0n;
  let lsp = 0n;
  for (const [i, input] of tx.inputs.entries()) {
    const id = `${input.previous_output.tx_hash}:${BigInt(input.previous_output.index)}`;
    if (seen.has(id) || BigInt(input.since) !== 0n) fail("a repeated or time-locked input");
    seen.add(id);
    const cell = await ckb<LiveCellResponse>(cfg, "get_live_cell", [input.previous_output, true]);
    if (cell.status !== "live" || !cell.cell || cell.cell.output.type || cell.cell.data.content !== "0x") {
      fail("an input that is not plain, unspent CKB");
    }
    const out = cell.cell!.output;
    const capacity = BigInt(out.capacity);
    total += capacity;
    if (sameScript(out.lock, lock)) {
      mine += capacity;
      walletInputs.push(i);
    } else if (sameScript(out.lock, cfg.wallet.remoteLock)) lsp += capacity;
    else fail("an input that belongs to someone else");
  }
  const channel = tx.outputs[0];
  if (
    channel.lock.code_hash !== cfg.network.fundingLock.code_hash ||
    channel.lock.hash_type !== cfg.network.fundingLock.hash_type ||
    !/^0x[0-9a-f]{40}$/.test(channel.lock.args) ||
    BigInt(channel.capacity) !== expected.fundingAmount + expected.remoteFundingAmount
  ) {
    fail("the channel output does not match");
  }
  let outputs = 0n;
  tx.outputs.forEach((output, i) => {
    if (output.type || tx.outputs_data[i] !== "0x") fail("an output that is not plain CKB");
    const capacity = BigInt(output.capacity);
    outputs += capacity;
    if (i === 0) return;
    if (sameScript(output.lock, lock)) mine -= capacity;
    else if (sameScript(output.lock, cfg.wallet.remoteLock)) lsp -= capacity;
    else fail("change going to someone else");
  });
  if (
    total < outputs ||
    total - outputs > CKB ||
    mine < expected.fundingAmount ||
    mine > expected.maxWalletDebit ||
    lsp < expected.remoteFundingAmount
  ) {
    fail("the amounts or the fee are off");
  }
  return { inputs: tx.inputs.map((input) => input.previous_output), fee: total - outputs, walletInputs };
}

/** The SDK's JSON transaction as a CCC transaction (same raw bytes, same hash). */
export function toCccTransaction(transaction: Transaction): ccc.Transaction {
  return JsonRpcTransformers.transactionTo({
    ...transaction,
    outputs: transaction.outputs.map((o) => ({ ...o, type: o.type ?? undefined })),
  } as unknown as Parameters<typeof JsonRpcTransformers.transactionTo>[0]);
}

/**
 * The funding side of opening a channel from the built-in key. Before signing,
 * it checks the LSP's proposed transaction (checkFunding).
 */
function fundingWallet(cfg: OwnWalletConfig, key: OwnKey, amount: bigint): FundingWallet {
  let approved: FundingTerms | undefined;
  const expected = fundingTerms(cfg, key.lock, amount);
  return {
    async getFundingTerms() {
      return expected;
    },
    async verifyFunding(tx, terms) {
      const checked = await checkFunding(cfg, key.lock, expected, tx, terms);
      approved = terms;
      return checked.inputs;
    },
    async signFundingTransaction(transaction) {
      if (!approved) throw new Error("Check the funding transaction first");
      const tx = toCccTransaction(transaction);
      const lock = JsonRpcTransformers.scriptTo(key.lock as unknown as Parameters<typeof JsonRpcTransformers.scriptTo>[0]);
      await tx.prepareSighashAllWitness(lock, 65, key.client);
      const signed = await key.signer.signOnlyTransaction(tx);
      return { ...transaction, witnesses: signed.witnesses.map((w) => w as `0x${string}`) };
    },
  };
}

// ---------- The channel session ----------

/**
 * What the sender has just agreed to in Salda's own screen. The SDK asks again
 * before it signs; the answer is yes only for that exact operation.
 */
type Expectation =
  | { kind: "openChannel"; amount: bigint }
  | { kind: "payInvoice"; amount: bigint; maxFee: bigint }
  | { kind: "closeChannel" };

let expecting: Expectation | null = null;

function confirm(request: ConfirmationRequest): boolean {
  // Channel-protocol signatures: the SDK has already checked them against what the
  // sender authorised (the funding terms, a payment's amount), as in the SDK's own example.
  if (request.kind === "sign") return true;
  const e = expecting;
  if (!e || e.kind !== request.kind) return false;
  if (request.kind === "openChannel" && e.kind === "openChannel") return request.details.terms.fundingAmount === e.amount;
  if (request.kind === "payInvoice" && e.kind === "payInvoice") {
    return request.details.amount === e.amount && request.details.feeBudget <= e.maxFee;
  }
  return request.kind === "closeChannel";
}

async function expect<T>(e: Expectation, run: () => Promise<T>): Promise<T> {
  expecting = e;
  try {
    return await run();
  } finally {
    expecting = null;
  }
}

export interface OwnSession {
  cfg: OwnWalletConfig;
  key: OwnKey;
  lsp: FiberLspManager;
  client: FiberLspClient | null;
  tenantId: string | null;
}

function lspConfig(cfg: OwnWalletConfig): FiberLspConfig {
  return {
    rpcUrl: new URL("/api/lsp/rpc", window.location.origin).href,
    nodePublicKey: cfg.nodePublicKey,
    network: { ...cfg.network, minimumShutdownFee: BigInt(cfg.network.minimumShutdownFee) },
  };
}

/** fetch with this browser's device header, so relayed calls show in its own Inspector. */
const deviceFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, headers: { ...((init?.headers as Record<string, string>) ?? {}), ...deviceHeaders() } });

const registration = {
  async register(proof: SdkModule.RegisterLspTenantParams): Promise<SdkModule.RegisterLspTenantResult> {
    const res = await fetch("/api/lsp", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...deviceHeaders() },
      body: JSON.stringify({ type: "register", proof }),
    });
    const body = (await res.json()) as { ok: boolean; result?: SdkModule.RegisterLspTenantResult; error?: string };
    if (!body.ok || !body.result) throw new Error(body.error || "Registration failed");
    return body.result;
  },
};

const storageName = (cfg: OwnWalletConfig) => `salda-own-${cfg.nodePublicKey.slice(2, 18)}`;
let openStorage: { close(): Promise<void> | void } | null = null;

/** Open this browser's wallet: the key, the SDK, and the channel client if registered. */
export async function startSession(cfg: OwnWalletConfig): Promise<OwnSession> {
  const sdk = await loadSdk();
  const key = await ownKey(cfg);
  await openStorage?.close();
  const storage = new sdk.BrowserStorage({ name: storageName(cfg), onUnlock: () => storagePassword() });
  openStorage = storage;
  const lsp = new sdk.fiberlsp({
    storage,
    chain: chainProvider(cfg),
    onConfirm: confirm,
    fetch: deviceFetch,
    signingPolicy: "auto",
    // Each payment takes a few signing rounds with the LSP over HTTP; poll briskly so it lands in seconds.
    pollIntervalMs: 300,
    // The LSP builds the funding transaction against the CKB chain before it answers; that takes 20-30 s
    // on testnet, past the SDK's default 30 s. The relay and nginx allow 85 s and 90 s.
    requestTimeoutMs: 80_000,
  });
  const session: OwnSession = { cfg, key, lsp, client: null, tenantId: null };
  const saved = stored(TENANT_STORAGE);
  const tenants = await lsp.listTenants();
  const tenant = tenants.find((t) => t.tenantId === saved) ?? tenants.find((t) => t.fiberLsp.nodePublicKey === cfg.nodePublicKey);
  if (tenant) {
    if (tenant.credentialStatus !== "available") {
      await lsp.setup({ tenantId: tenant.tenantId, fiberLsp: lspConfig(cfg), registration, refresh: tenant.credentialStatus === "refreshRequired" });
    }
    session.tenantId = tenant.tenantId;
    session.client = lsp.createClient(tenant.tenantId);
    store(TENANT_STORAGE, tenant.tenantId);
  }
  return session;
}

/**
 * Forget this browser's channel identity and its records, keeping the CKB key.
 * Only for a channel that never got funded (the LSP no longer knows it and the
 * wallet's CKB is all still on chain): with a funded channel this would throw
 * away the keys that control it. The caller checks that first.
 */
export async function resetChannelStore(cfg: OwnWalletConfig): Promise<void> {
  await openStorage?.close();
  openStorage = null;
  window.localStorage.removeItem(TENANT_STORAGE);
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(storageName(cfg));
    req.onsuccess = () => resolve();
    req.onerror = () => reject(new Error("This browser could not clear the old channel."));
    req.onblocked = () => reject(new Error("Close Salda's other tabs, then try again."));
  });
}

/** Register this browser's channel identity with the LSP, once. */
export async function registerSession(session: OwnSession): Promise<void> {
  if (session.client) return;
  const tenant = await session.lsp.setup({ fiberLsp: lspConfig(session.cfg), registration });
  store(TENANT_STORAGE, tenant.tenantId);
  session.tenantId = tenant.tenantId;
  session.client = session.lsp.createClient(tenant.tenantId);
}

/**
 * Open (or resume opening) the channel with `amount` shannons. Without `wallet`
 * the built-in key funds it; a connected wallet passes its own FundingWallet
 * (connect-wallet.ts externalFundingWallet). Channel updates are signed by the
 * SDK in this browser either way.
 */
export async function openOwnChannel(session: OwnSession, amount: bigint, wallet?: FundingWallet): Promise<ChannelInfo> {
  if (!session.client) throw new Error("Register the wallet first.");
  const client = session.client;
  return expect({ kind: "openChannel", amount }, () =>
    client.openChannel({ wallet: wallet ?? fundingWallet(session.cfg, session.key, amount) })
  );
}

/** The channel to pay from: the newest one that is not closed. */
export function currentChannel(channels: ChannelInfo[]): ChannelInfo | null {
  const open = channels.filter((c) => !c.closed && !/clos/i.test(c.state));
  open.sort((a, b) => Number(b.ready) - Number(a.ready) || b.version - a.version);
  return open[0] ?? null;
}

/**
 * Pay an invoice from the sender's own channel. Returns once the SDK has
 * accepted the payment; a hold invoice stays in flight until it is released.
 */
export async function payFromOwn(
  session: OwnSession,
  channelId: `0x${string}`,
  invoice: string,
  amount: bigint,
  maxFee: bigint
): Promise<PaymentInfo> {
  if (!session.client) throw new Error("Your wallet is not set up yet.");
  const client = session.client;
  const parsed = client.parseInvoice(invoice);
  if (parsed.amount !== amount) throw new Error("The payment request does not match the amount you agreed to.");
  return expect({ kind: "payInvoice", amount, maxFee }, () => client.payInvoice({ channelId, invoice, maxFee }));
}

/** Wait until a payment from this wallet has finished, either way. */
export async function waitForPayment(session: OwnSession, paymentHash: `0x${string}`, timeoutMs = 60_000): Promise<PaymentInfo> {
  if (!session.client) throw new Error("Your wallet is not set up yet.");
  const started = Date.now();
  for (;;) {
    const p = await session.client.getPayment({ paymentHash, direction: "outgoing" });
    if (p?.complete) return p;
    if (Date.now() - started > timeoutMs) throw new Error("The payment is taking longer than usual. It will finish in the background.");
    await new Promise((r) => setTimeout(r, 250));
  }
}

/** Starter test CKB from Salda's testnet gas station. */
export async function askForStarterCkb(address: string): Promise<{ txHash: string; ckb: number }> {
  const res = await fetch("/api/lsp", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...deviceHeaders() },
    body: JSON.stringify({ type: "station", address }),
  });
  const body = (await res.json()) as { ok: boolean; result?: { txHash: string; ckb: number }; error?: string };
  if (!body.ok || !body.result) throw new Error(body.error || "Could not send starter test CKB");
  return body.result;
}
