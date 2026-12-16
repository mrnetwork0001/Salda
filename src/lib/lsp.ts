// A wallet of the sender's own, through Salda's hosted Fiber LSP (fnn v0.11).
//
// Everywhere else in Salda the money moves over Salda's own channel, from the
// sender's node in Milan. Here the sender holds the keys instead: the browser
// makes a CKB key and a channel identity, funds a channel to the LSP from that
// key, and signs every channel update itself (fiber-lsp-sdk). Salda's server
// does three things only:
//
//  - hands out the network's trusted settings (scripts, cell deps, the LSP key);
//  - registers the browser as a tenant of the LSP with the operator token, which
//    never leaves the server, and remembers which guest wallet it belongs to;
//  - relays the browser's own JSON-RPC calls to the LSP (gateway.relayTenant),
//    with the browser's tenant token.
//
// On testnet it can also give a new wallet a starter amount of test CKB from a
// small "gas station" wallet, so a visitor can open a channel without a faucet.
//
// Server only.

import fs from "fs";
import path from "path";
import { ccc } from "@ckb-ccc/core";
import { hasLsp, rpc } from "./gateway";
import { getAsset } from "./money";
import type { Script } from "./types";
import { dataDir } from "./world";

const CKB = 100_000_000n;

/** CKB testnet's genesis hash; the LSP must be on this chain. */
const TESTNET_GENESIS = "0x10639e0895502b5688a6be8cf69460d76541bfa4821629d86d62ba0aae3f9606";

/**
 * Fiber's channel contracts on CKB testnet, as in fnn's own testnet config
 * (identical in v0.10.1 and v0.11.0). The FundingLock's code cell is found
 * through its type id, so an upgrade of the contract is picked up.
 */
const TESTNET_CHANNEL = {
  fundingLock: {
    code_hash: "0x6c67887fe201ee0c7853f1682c0b77c0e6214044c156c7558269390a8afa6d7c",
    hash_type: "type",
    args: "0x",
  },
  commitmentLock: {
    code_hash: "0x740dee83f87c6f309824d8fd3fbdd3c8380ee6fc9acc90b1a748438afcdf81d8",
    hash_type: "type",
    args: "0x",
  },
  fundingTypeId: "0x3cb7c0304fe53f75bb5727e2484d0beae4bd99d979813c6fc97c3cca569f10f6",
  ckbAuth: {
    out_point: { tx_hash: "0x12c569a258dd9c5bd99f632bb8314b1263b90921ba31496467580d6b79dd14a7", index: "0x0" },
    dep_type: "code",
  },
  /** Both channel scripts take two cell deps: the script and ckb_auth. */
  commitmentCellDeps: 2,
  /** A testnet epoch targets four hours. */
  epochDurationMs: 14_400_000,
  minimumShutdownFee: CKB,
  /** The default secp256k1 lock's dep group on testnet. */
  defaultLockDep: {
    out_point: { tx_hash: "0xf8de3bb47d055cdf460d93a2a6e1b05f7432f9777c8c474abf4eec1d4aee5d37", index: "0x0" },
    dep_type: "dep_group",
  },
} as const;

const TYPE_ID_CODE_HASH = "0x00000000000000000000000000000000000000000000000000545950455f4944";

/** The public CKB testnet node the browser checks the chain with, independently of Salda. */
export function ckbRpcUrl(): string {
  return process.env.SALDA_CKB_RPC_URL || "https://testnet.ckbapp.dev/";
}

interface CellDep {
  out_point: { tx_hash: string; index: string };
  dep_type: string;
}

/** What the browser needs to run the channel SDK. Amounts are decimal strings of shannons. */
export interface OwnWalletConfig {
  enabled: true;
  nodePublicKey: string;
  nodeName: string;
  network: {
    currency: "Fibt";
    fundingLock: Script;
    commitmentLock: Script;
    commitmentCellDeps: number;
    epochDurationMs: number;
    minimumShutdownFee: string;
    fundingCellDeps: CellDep[];
  };
  wallet: {
    /** The least a sender can put in a channel. */
    minFunding: string;
    /** What the LSP adds to every channel, so the sender can also be paid. */
    remoteFunding: string;
    /** The LSP's own lock: its inputs and change in the funding transaction. */
    remoteLock: Script;
    defaultLockDep: CellDep;
  };
  ckbRpcUrl: string;
  /** Asset units (CKB) per internal euro, for showing a CKB balance in the sender's currency. */
  unitsPerEur: number;
  station: { enabled: boolean; dropCkb: number };
}

export type OwnWalletStatus = OwnWalletConfig | { enabled: false; reason: string };

interface LspNodeInfo {
  pubkey: string;
  node_name?: string;
  chain_hash: string;
  default_funding_lock_script: Script;
  auto_accept_channel_ckb_funding_amount: string;
  open_channel_auto_accept_min_ckb_funding_amount: string;
}

async function ckbCall<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(ckbRpcUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (body.error || !("result" in body)) throw new Error(`CKB ${method}: ${body.error?.message ?? "no result"}`);
  return body.result as T;
}

/** The live code cell of a type-id script, as a code cell dep. */
async function typeIdDep(args: string): Promise<CellDep> {
  const found = await ckbCall<{ objects: { out_point: { tx_hash: string; index: string } }[] }>("get_cells", [
    { script: { code_hash: TYPE_ID_CODE_HASH, hash_type: "type", args }, script_type: "type", script_search_mode: "exact" },
    "asc",
    "0x2",
  ]);
  if (found.objects.length !== 1) throw new Error("Cannot find Fiber's channel contract on CKB testnet");
  return { out_point: found.objects[0].out_point, dep_type: "code" };
}

let cached: { at: number; value: OwnWalletConfig } | null = null;

/** The trusted settings for a sender's own wallet, or why there is none. */
export async function ownWalletStatus(): Promise<OwnWalletStatus> {
  if (!hasLsp()) return { enabled: false, reason: "This Salda has no LSP running, so payments use Salda's own channel." };
  if (cached && Date.now() - cached.at < 5 * 60_000) return { ...cached.value, station: stationInfo() };
  try {
    const info = await rpc<LspNodeInfo>("lsp", "node_info", {}, { silent: true });
    const status = await rpc<{ public_node_id: string }>("lsp", "lsp_get_status", {}, { silent: true });
    if (info.chain_hash !== TESTNET_GENESIS) throw new Error("The LSP is not on CKB testnet");
    if (info.pubkey !== status.public_node_id) throw new Error("The LSP's identity does not match");
    const remote = BigInt(info.auto_accept_channel_ckb_funding_amount);
    const min = BigInt(info.open_channel_auto_accept_min_ckb_funding_amount);
    if (!min || remote <= 99n * CKB) throw new Error("The LSP does not accept channels from senders");
    const value: OwnWalletConfig = {
      enabled: true,
      nodePublicKey: info.pubkey,
      nodeName: info.node_name || "Salda LSP",
      network: {
        currency: "Fibt",
        fundingLock: TESTNET_CHANNEL.fundingLock,
        commitmentLock: TESTNET_CHANNEL.commitmentLock,
        commitmentCellDeps: TESTNET_CHANNEL.commitmentCellDeps,
        epochDurationMs: TESTNET_CHANNEL.epochDurationMs,
        minimumShutdownFee: TESTNET_CHANNEL.minimumShutdownFee.toString(),
        fundingCellDeps: [await typeIdDep(TESTNET_CHANNEL.fundingTypeId), TESTNET_CHANNEL.ckbAuth],
      },
      wallet: {
        // fnn keeps a cell's worth (61-63 CKB) of the amount back as a reserve and auto-accepts only when
        // what is left reaches the LSP's minimum; below that the opening waits for a manual accept that never comes.
        minFunding: (min + 100n * CKB).toString(),
        remoteFunding: remote.toString(),
        remoteLock: info.default_funding_lock_script,
        defaultLockDep: TESTNET_CHANNEL.defaultLockDep,
      },
      ckbRpcUrl: ckbRpcUrl(),
      unitsPerEur: getAsset().unitsPerEur,
      station: stationInfo(),
    };
    cached = { at: Date.now(), value };
    return value;
  } catch (err) {
    return { enabled: false, reason: `The LSP is not reachable right now (${err instanceof Error ? err.message : String(err)}).` };
  }
}

// ---------- Which guest wallet registered which tenant, and the station's drops ----------

interface Ledger {
  wallets: Record<string, { roots: string[]; tenants: string[]; at: string }>;
  drops: { wallet: string; address: string; ckb: number; tx: string; at: string }[];
}

const ledgerFile = () => path.join(dataDir(), "own-wallets.json");

function readLedger(): Ledger {
  try {
    const l = JSON.parse(fs.readFileSync(ledgerFile(), "utf8")) as Ledger;
    return { wallets: l.wallets ?? {}, drops: l.drops ?? [] };
  } catch {
    return { wallets: {}, drops: [] };
  }
}

function writeLedger(l: Ledger): void {
  fs.mkdirSync(path.dirname(ledgerFile()), { recursive: true });
  fs.writeFileSync(ledgerFile(), JSON.stringify(l, null, 1));
}

/** Channel identities one guest wallet may register (a new browser, a cleared one). */
const MAX_ROOTS_PER_WALLET = 3;

const isHex = (v: unknown, bytes?: number): v is string =>
  typeof v === "string" && (bytes ? new RegExp(`^0x[0-9a-f]{${bytes * 2}}$`) : /^0x[0-9a-f]{1,64}$/).test(v);

export interface RegisterProof {
  root_signer_pubkey: string;
  request_id: string;
  signed_at: string;
  signature: string;
}

/**
 * Register a browser's channel identity with the LSP, or refresh its token.
 * The proof is signed in the browser by the identity's root key; the LSP checks
 * it. The operator token that authorises registration stays on this server.
 */
export async function registerTenant(wallet: string | null, proof: Partial<RegisterProof>): Promise<unknown> {
  if (!hasLsp()) throw new Error("This Salda has no LSP running.");
  if (!wallet) throw new Error("Open Salda in a browser to make a wallet of your own.");
  const root = typeof proof.root_signer_pubkey === "string" ? proof.root_signer_pubkey.toLowerCase() : "";
  if (!/^0[23][0-9a-f]{64}$/.test(root.replace(/^0x/, "")) || !isHex(proof.request_id) || !isHex(proof.signed_at)) {
    throw new Error("The wallet's registration is malformed. Reload the page and try again.");
  }
  if (typeof proof.signature !== "string" || !/^[0-9A-Za-z+/=_x-]{16,1000}$/.test(proof.signature)) {
    throw new Error("The wallet's registration is malformed. Reload the page and try again.");
  }
  const ledger = readLedger();
  const mine = (ledger.wallets[wallet] ??= { roots: [], tenants: [], at: new Date().toISOString() });
  if (!mine.roots.includes(root)) {
    if (mine.roots.length >= MAX_ROOTS_PER_WALLET) {
      throw new Error("This browser has made the most wallets Salda allows. Use the one you have.");
    }
    // Reserve the identity first, so a lost reply can be retried with the same one.
    mine.roots.push(root);
    writeLedger(ledger);
  }
  const result = await rpc<{ tenant?: { tenant_id?: string } }>(
    "lsp",
    "lsp_register_tenant",
    {
      root_signer_pubkey: proof.root_signer_pubkey,
      request_id: proof.request_id,
      signed_at: proof.signed_at,
      signature: proof.signature,
    },
    { note: "registers your own wallet with the LSP" }
  );
  const tenantId = result.tenant?.tenant_id;
  if (tenantId && !mine.tenants.includes(tenantId)) {
    mine.tenants.push(tenantId);
    writeLedger(ledger);
  }
  return result;
}

// ---------- Gas station: starter test CKB for a new wallet ----------

function stationKey(): string | null {
  const file = process.env.SALDA_STATION_KEY_FILE;
  if (!file) return null;
  try {
    const key = fs.readFileSync(file, "utf8").trim();
    return /^0x[0-9a-f]{64}$/.test(key) ? key : null;
  } catch {
    return null;
  }
}

/** Test CKB given to each new wallet: enough to open a channel and pay a few things. */
function dropCkb(): number {
  return Number(process.env.SALDA_STATION_DROP_CKB) || 1000;
}

/** All drops in a UTC day, across every visitor. */
function dayCapCkb(): number {
  return Number(process.env.SALDA_STATION_DAY_CKB) || 20_000;
}

function stationInfo(): { enabled: boolean; dropCkb: number } {
  return { enabled: hasLsp() && stationKey() !== null, dropCkb: dropCkb() };
}

let stationBusy: Promise<unknown> = Promise.resolve();

/**
 * The locks a starter drop may go to: the built-in wallet's default lock, and a
 * connected JoyID or Omnilock (MetaMask and other EVM or Bitcoin wallets) account.
 */
const STATION_LOCKS = [ccc.KnownScript.Secp256k1Blake160, ccc.KnownScript.JoyId, ccc.KnownScript.OmniLock] as const;

/**
 * Send a new wallet its starter test CKB, once per guest wallet and per address.
 * Testnet only: the address must be a testnet address with the default lock, or
 * a JoyID or Omnilock one (a connected wallet).
 */
export async function stationDrop(wallet: string | null, address: unknown): Promise<{ txHash: string; ckb: number }> {
  const key = stationKey();
  if (!hasLsp() || !key) throw new Error("Starter test CKB is not available here. Use the CKB testnet faucet instead.");
  if (!wallet) throw new Error("Open Salda in a browser to get starter test CKB.");
  if (typeof address !== "string" || !address.startsWith("ckt1") || address.length > 120) {
    throw new Error("That is not a CKB testnet address.");
  }
  const run = async () => {
    const client = new ccc.ClientPublicTestnet({ url: ckbRpcUrl() });
    let to: ccc.Address;
    try {
      to = await ccc.Address.fromString(address, client);
    } catch {
      throw new Error("That is not a CKB testnet address.");
    }
    const known = await Promise.all(STATION_LOCKS.map((k) => client.getKnownScript(k)));
    if (to.script.hashType !== "type" || !known.some((k) => k.hashType === "type" && k.codeHash === to.script.codeHash)) {
      throw new Error("Starter test CKB only goes to a Salda wallet, or a connected JoyID or MetaMask wallet.");
    }
    // One drop per lock, however its address is written (old short or full formats).
    const canonical = to.toString();
    const ledger = readLedger();
    if (ledger.drops.some((d) => d.wallet === wallet || d.address === address || d.address === canonical)) {
      throw new Error("This wallet already had its starter test CKB. The CKB testnet faucet gives more.");
    }
    const today = new Date().toISOString().slice(0, 10);
    const usedToday = ledger.drops.filter((d) => d.at.startsWith(today)).reduce((sum, d) => sum + d.ckb, 0);
    const ckb = dropCkb();
    if (usedToday + ckb > dayCapCkb()) {
      throw new Error("Today's starter test CKB is used up. The CKB testnet faucet gives more.");
    }
    const signer = new ccc.SignerCkbPrivateKey(client, key);
    const tx = ccc.Transaction.from({ outputs: [{ lock: to.script, capacity: ccc.fixedPointFrom(ckb) }] });
    await tx.completeInputsByCapacity(signer);
    await tx.completeFeeBy(signer, 1000);
    const txHash = await signer.sendTransaction(tx);
    ledger.drops.push({ wallet, address: canonical, ckb, tx: txHash, at: new Date().toISOString() });
    writeLedger(ledger);
    return { txHash, ckb };
  };
  // One drop at a time: two at once would try to spend the same station cells.
  const next = stationBusy.then(run, run);
  stationBusy = next.catch(() => undefined);
  return next;
}
