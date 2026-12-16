"use client";

// Connect a wallet the sender already has, to fund their own channel.
//
// The built-in wallet (own-wallet.ts) stays the default. Here the sender can
// instead connect JoyID (a passkey, no extension), MetaMask or another EVM
// wallet (EIP-6963, through Omnilock), UTXO Global, or OKX / UniSat (Bitcoin
// accounts, through Omnilock). That wallet then funds the channel: its lock is
// the channel's funding lock and its shutdown script, so closing returns the
// money to it. Channel updates are still signed by fiber-lsp-sdk in this
// browser; the connected wallet signs only the funding transaction, and only
// after it has been checked here against the chain (own-wallet.ts checkFunding).
//
// Testnet only. Browser only.

import { ccc } from "@ckb-ccc/core";
import { JsonRpcTransformers } from "@ckb-ccc/core/advanced";
import type { CellDep as SdkCellDep, FundingTerms, FundingWallet, Script as SdkScript, Transaction } from "fiber-lsp-sdk";
import { CKB, checkFunding, fundingTerms, ownBalance, toCccTransaction, type OwnWalletConfig } from "./own-wallet";

export interface WalletOption {
  id: string;
  name: string;
  /** Image src usable in <img>: the wallet's own (EIP-6963) or a data: URL. */
  icon: string;
  chain: "CKB" | "EVM" | "BTC";
  /** False when the wallet is not installed in this browser (or cannot run here). */
  available: boolean;
  installUrl?: string;
  note?: string;
}

export interface ConnectedWallet {
  id: string;
  name: string;
  icon: string;
  /** ckt1… testnet address. */
  address: string;
  /** The wallet's lock, in fiber-lsp-sdk's JSON shape. */
  lock: SdkScript;
  /** The cell deps the wallet's lock needs, in fiber-lsp-sdk's JSON shape. */
  cellDeps: SdkCellDep[];
}

export type FundingStage = "checking" | "signing" | "submitted";

const STORAGE = "salda.own.external";

/** Which kind of lock a wallet's account is: decides witness size and fee rate. */
type LockKind = "joyid" | "omnilock" | "secp";

// CKB testnet code hashes (all hash_type "type"), as in @ckb-ccc/core 1.25's testnet known scripts.
const CODE_HASH: Record<LockKind, string> = {
  joyid: "0xd23761b364210735c19c60561d213fb3beae2fd6172743719eff6920e020baac",
  omnilock: "0xf329effd1c475a2978453c8600e1eaf0bc2087ee093c3ee64cc96ec6847752cb",
  secp: "0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8",
};
const KNOWN: Record<LockKind, ccc.KnownScript> = {
  joyid: ccc.KnownScript.JoyId,
  omnilock: ccc.KnownScript.OmniLock,
  secp: ccc.KnownScript.Secp256k1Blake160,
};

function lockKind(lock: SdkScript): LockKind | null {
  if (lock.hash_type !== "type") return null;
  const found = (Object.keys(CODE_HASH) as LockKind[]).find((k) => CODE_HASH[k] === lock.code_hash);
  return found ?? null;
}

/**
 * The size of the wallet's signed witness (a WitnessArgs holding only a lock of
 * L bytes serializes to 20 + L). fnn sizes the funding fee for 85 (secp256k1).
 * JoyID's WebAuthn signature is a few hundred bytes; 1,000 is CCC's own budget.
 */
const SIGNED_WITNESS_BYTES: Record<LockKind, number> = { secp: 85, omnilock: 105, joyid: 1020 };

/**
 * Funding fee rate (shannons per 1,000 bytes) asked of fnn. fnn pays rate x size
 * of a secp256k1-sized transaction, while the network needs at least 1,000 per
 * 1,000 bytes of the real one: 4,000 covers a JoyID or Omnilock signature with
 * room to spare (and any rounding for a plain secp256k1 wallet) and still costs
 * only a few thousand shannons.
 */
const FUNDING_FEE_RATE = 4000n;

/** CKB kept back in the wallet: change needs a cell (61-63 CKB) and the fee. */
const RESERVE = 70n * CKB;

// ---------- Wallet packages, signers, and the CKB client ----------

type WalletModules = {
  JoyId: typeof import("@ckb-ccc/joy-id").JoyId;
  Eip6963: typeof import("@ckb-ccc/eip6963").Eip6963;
  Okx: typeof import("@ckb-ccc/okx").Okx;
  UniSat: typeof import("@ckb-ccc/uni-sat").UniSat;
  UtxoGlobal: typeof import("@ckb-ccc/utxo-global").UtxoGlobal;
};

let modulesPromise: Promise<WalletModules> | null = null;

/** The wallet packages, loaded on first use so they stay out of the app's first load. */
function loadWalletModules(): Promise<WalletModules> {
  modulesPromise ??= Promise.all([
    import("@ckb-ccc/joy-id"),
    import("@ckb-ccc/eip6963"),
    import("@ckb-ccc/okx"),
    import("@ckb-ccc/uni-sat"),
    import("@ckb-ccc/utxo-global"),
  ]).then(([j, e, o, u, x]) => ({ JoyId: j.JoyId, Eip6963: e.Eip6963, Okx: o.Okx, UniSat: u.UniSat, UtxoGlobal: x.UtxoGlobal }));
  modulesPromise.catch(() => (modulesPromise = null));
  return modulesPromise;
}

let clientFor: { url: string; client: ccc.Client } | null = null;

/** One CKB client per RPC URL, shared by every signer so cells read once are cached for all. */
function cccClient(cfg: OwnWalletConfig): ccc.Client {
  if (clientFor?.url !== cfg.ckbRpcUrl) {
    clientFor = { url: cfg.ckbRpcUrl, client: new ccc.ClientPublicTestnet({ url: cfg.ckbRpcUrl, fallbacks: [] }) };
    entries.clear();
    evmWatch?.();
    evmWatch = null;
  }
  return clientFor.client;
}

interface Entry {
  option: WalletOption;
  signer: ccc.Signer | null;
}

// ---------- Privy (email or Google) ----------

/** An EIP-1193 provider, as Privy's embedded Ethereum wallet gives one. */
export interface Eip1193Like {
  request(args: { method: string; params?: unknown[] | Record<string, unknown> }): Promise<unknown>;
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  removeListener(event: string, listener: (...args: unknown[]) => void): unknown;
}

/** What privy-bridge.tsx registers once Privy's React provider is mounted. */
export interface PrivyBridge {
  /** Sign in if needed (Privy's own window) and return the embedded wallet's provider. */
  connect(): Promise<Eip1193Like>;
  /** The embedded wallet's provider if already signed in, else null. Asks nothing. */
  current(): Promise<Eip1193Like | null>;
  logout(): Promise<void>;
}

/** Privy is offered only when the app has a Privy app id. */
export const privyEnabled = (): boolean => !!process.env.NEXT_PUBLIC_PRIVY_APP_ID;
/** Set while a Privy sign-in is under way, so a Google redirect back to the page can finish connecting. */
export const PRIVY_PENDING = "salda.own.privy-pending";

let privyBridge: PrivyBridge | null = null;
let privyWaiters: ((b: PrivyBridge) => void)[] = [];

export function registerPrivyBridge(bridge: PrivyBridge | null): void {
  privyBridge = bridge;
  if (bridge) {
    const waiting = privyWaiters;
    privyWaiters = [];
    waiting.forEach((w) => w(bridge));
  }
}

function waitForPrivy(timeoutMs: number): Promise<PrivyBridge | null> {
  if (privyBridge) return Promise.resolve(privyBridge);
  return new Promise((resolve) => {
    const done = (b: PrivyBridge | null) => {
      clearTimeout(timer);
      privyWaiters = privyWaiters.filter((w) => w !== done);
      resolve(b);
    };
    const timer = setTimeout(() => done(null), timeoutMs);
    privyWaiters.push(done);
  });
}

async function privyEntry(cfg: OwnWalletConfig, provider: Eip1193Like): Promise<Entry> {
  const m = await loadWalletModules();
  const signer = new m.Eip6963.Signer(cccClient(cfg), provider as unknown as ConstructorParameters<typeof m.Eip6963.Signer>[1]);
  const entry: Entry = { option: { id: "privy", ...PRIVY_OPTION }, signer };
  entries.set("privy", entry);
  return entry;
}

/** Every wallet offered, by id, with its signer when it can run in this browser. */
const entries = new Map<string, Entry>();
let evmWatch: (() => void) | null = null;

const svg = (body: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">${body}</svg>`)}`;
const monogram = (bg: string, fg: string, text: string) =>
  svg(
    `<rect width="40" height="40" rx="10" fill="${bg}"/><text x="20" y="26" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="${text.length > 1 ? 14 : 18}" font-weight="700" fill="${fg}">${text}</text>`
  );

/** The wallets' own logos (public/wallets, from the CCC wallet connector); a browser wallet announces its own. */
const ICON = {
  joyid: "/wallets/joyid.svg",
  evm: monogram("#627EEA", "#FFFFFF", "Ξ"),
  metamask: "/wallets/metamask.svg",
  okx: "/wallets/okx.svg",
  unisat: "/wallets/unisat.svg",
  utxo: "/wallets/utxo-global.svg",
  privy: svg(
    `<rect width="40" height="40" rx="10" fill="#0F6B4F"/><rect x="10" y="13" width="20" height="14" rx="2.5" fill="none" stroke="#FFFFFF" stroke-width="2"/><path d="M11 15l9 6.5 9-6.5" fill="none" stroke="#E9A23B" stroke-width="2" stroke-linejoin="round"/>`
  ),
};

const PRIVY_OPTION: Omit<WalletOption, "id"> = {
  name: "Email or Google",
  icon: ICON.privy,
  chain: "EVM",
  available: true,
  note: "No wallet yet? Privy makes one for you",
};

const INSTALL = {
  metamask: "https://metamask.io/download/",
  okx: "https://web3.okx.com/download",
  unisat: "https://unisat.io/download",
  utxo: "https://utxo.global/",
};

function put(id: string, option: Omit<WalletOption, "id">, signer: ccc.Signer | null): void {
  entries.set(id, { option: { id, ...option }, signer });
}

/** Absolute URL of Salda's logo, shown on JoyID's approval page. */
const appLogo = () => new URL("/icon.svg", window.location.origin).href;

/** Find the wallets this browser has. EVM wallets keep announcing themselves after this. */
async function discover(cfg: OwnWalletConfig): Promise<void> {
  const client = cccClient(cfg);
  const m = await loadWalletModules();

  if (!entries.has("joyid")) {
    const joy = m.JoyId.getJoyIdSigners(client, "Salda", appLogo()).find((s) => s.name === "CKB")?.signer ?? null;
    const usable = !!joy && !(joy instanceof ccc.SignerAlwaysError);
    put(
      "joyid",
      {
        name: "JoyID",
        icon: ICON.joyid,
        chain: "CKB",
        available: usable,
        note: usable ? "Passkey, no extension needed" : "Open Salda in a regular browser to use JoyID",
      },
      usable ? joy : null
    );
  }

  if (!evmWatch) {
    const factory = new m.Eip6963.SignerFactory(client);
    evmWatch = factory.subscribeSigners((signer, detail) => {
      if (detail) {
        const id = `evm:${detail.info.rdns || detail.info.uuid}`;
        if (entries.get(id)?.signer) return;
        put(id, { name: detail.info.name, icon: detail.info.icon || ICON.evm, chain: "EVM", available: true, note: "Uses your Ethereum account" }, signer);
      } else {
        // window.ethereum without an EIP-6963 announcement (an older extension).
        put("evm", { name: "Browser wallet", icon: ICON.evm, chain: "EVM", available: true, note: "Uses your Ethereum account" }, signer);
      }
    });
    // Extensions answer the request event at once; give slower ones a moment.
    await new Promise((r) => setTimeout(r, 250));
  }

  const utxo = m.UtxoGlobal.getUtxoGlobalSigners(client).find((s) => s.name === "CKB")?.signer ?? null;
  put("utxo-global", { name: "UTXO Global", icon: ICON.utxo, chain: "CKB", available: !!utxo, installUrl: INSTALL.utxo, note: "CKB wallet extension" }, utxo);

  const okx = m.Okx.getOKXSigners(client).find((s) => s.name === "BTC")?.signer ?? null;
  put("okx", { name: "OKX Wallet (Bitcoin)", icon: ICON.okx, chain: "BTC", available: !!okx, installUrl: INSTALL.okx, note: "Uses your Bitcoin account" }, okx);

  const uni = m.UniSat.getUniSatSigners(client).find((s) => s.name === "BTC")?.signer ?? null;
  put("unisat", { name: "UniSat", icon: ICON.unisat, chain: "BTC", available: !!uni, installUrl: INSTALL.unisat, note: "Uses your Bitcoin account" }, uni);
}

/** The wallets to offer, in order. JoyID first; wallets not installed come with an install link. */
export async function listWalletOptions(cfg: OwnWalletConfig): Promise<WalletOption[]> {
  await discover(cfg);
  const all = [...entries.values()].map((e) => e.option);
  const evm = all.filter((o) => o.chain === "EVM" && o.id !== "evm");
  // The legacy window.ethereum entry is usually one of the announced wallets again.
  const legacy = evm.length ? [] : all.filter((o) => o.id === "evm");
  const metamask: WalletOption[] = evm.length || legacy.length
    ? []
    : [{ id: "evm:io.metamask", name: "MetaMask", icon: ICON.metamask, chain: "EVM", available: false, installUrl: INSTALL.metamask, note: "Uses your Ethereum account" }];
  const byId = (id: string) => all.filter((o) => o.id === id);
  const privy: WalletOption[] = privyEnabled() ? [{ id: "privy", ...PRIVY_OPTION }] : [];
  return [...byId("joyid"), ...privy, ...evm, ...legacy, ...metamask, ...byId("utxo-global"), ...byId("okx"), ...byId("unisat")];
}

// ---------- Errors in plain words ----------

function walletError(err: unknown, name: string): Error {
  const e = (err ?? {}) as { code?: unknown; error?: unknown; message?: unknown };
  const msg = typeof e.message === "string" ? e.message : String(err);
  if (e.code === 4001 || e.code === "ACTION_REJECTED" || /reject|denied|declin|user cancel|canceled by user|cancelled by user/i.test(msg)) {
    return new Error("Your wallet declined the request.");
  }
  if (e.error === "cancelled" || /popup closed/i.test(msg)) return new Error(`The ${name} window was closed before you approved.`);
  if (e.error === "NotSupported" || /blocked/i.test(msg)) {
    return new Error("Your browser blocked the wallet window. Allow pop-ups for this site, then try again.");
  }
  if (e.error === "timeout") return new Error(`${name} did not answer in time. Try again.`);
  if (/not connected/i.test(msg)) return new Error(`${name} is not connected any more. Connect it again.`);
  return new Error(`${name} could not finish: ${msg}`);
}

// ---------- Connecting ----------

interface Saved {
  id: string;
  address: string;
}

function readSaved(): Saved | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(STORAGE) ?? "null") as Saved | null;
    return v && typeof v.id === "string" ? v : null;
  } catch {
    return null;
  }
}

function forget(): void {
  try {
    window.localStorage.removeItem(STORAGE);
  } catch {
    // Storage blocked: nothing was kept.
  }
}

/** The connected wallet's address, lock and cell deps (resolved live, so upgraded scripts are picked up). */
async function describe(cfg: OwnWalletConfig, id: string, entry: Entry, signer: ccc.Signer): Promise<ConnectedWallet> {
  const client = cccClient(cfg);
  const name = entry.option.name;
  let addr: ccc.Address;
  try {
    addr = await signer.getRecommendedAddressObj();
  } catch (err) {
    throw walletError(err, name);
  }
  const lock = JsonRpcTransformers.scriptFrom(addr.script) as SdkScript;
  const kind = lockKind(lock);
  if (!kind) throw new Error(`${name}'s account type cannot fund a channel yet. Try JoyID or MetaMask.`);
  if (kind === "joyid") {
    let keyType = "";
    try {
      keyType = (JSON.parse(await signer.getIdentity()) as { keyType?: string }).keyType ?? "";
    } catch {
      // Older connection records carry no key type; the main key is the default.
    }
    if (keyType.startsWith("sub")) {
      throw new Error("This JoyID sign-in uses a secondary device. Connect with the device you created your JoyID on.");
    }
  }
  const info = await client.getKnownScript(KNOWN[kind]);
  if (info.codeHash !== lock.code_hash) throw new Error(`${name}'s account type cannot fund a channel yet.`);
  const deps = await client.getCellDeps(info.cellDeps);
  const cellDeps = deps.map((d) => JsonRpcTransformers.cellDepFrom(d) as SdkCellDep);
  return { id, name, icon: entry.option.icon, address: addr.toString(), lock, cellDeps };
}

async function finishConnect(cfg: OwnWalletConfig, id: string, entry: Entry, signer: ccc.Signer, started: Promise<void>): Promise<ConnectedWallet> {
  try {
    await started;
  } catch (err) {
    throw walletError(err, entry.option.name);
  }
  let wallet: ConnectedWallet;
  try {
    wallet = await describe(cfg, id, entry, signer);
  } catch (err) {
    if (id === "joyid") await signer.disconnect().catch(() => undefined);
    throw err;
  }
  try {
    window.localStorage.setItem(STORAGE, JSON.stringify({ id, address: wallet.address } satisfies Saved));
  } catch {
    // Storage blocked: the wallet stays connected for this visit only.
  }
  return wallet;
}

/**
 * Connect the wallet `id` (from listWalletOptions). Call it straight from a
 * click handler, with no await before it: the wallet's approval window (JoyID's
 * popup) opens synchronously in this call when listWalletOptions has run.
 */
export function connectWallet(cfg: OwnWalletConfig, id: string): Promise<ConnectedWallet> {
  if (id === "privy") {
    return (async () => {
      const bridge = await waitForPrivy(15_000);
      if (!bridge) throw new Error("Email sign-in is still loading. Try again in a moment.");
      try {
        window.sessionStorage.setItem(PRIVY_PENDING, "1");
      } catch {
        // Storage blocked: a Google redirect then needs one more click.
      }
      let provider: Eip1193Like;
      try {
        provider = await bridge.connect();
      } catch (err) {
        window.sessionStorage.removeItem(PRIVY_PENDING);
        throw walletError(err, "Privy");
      }
      window.sessionStorage.removeItem(PRIVY_PENDING);
      const entry = await privyEntry(cfg, provider);
      return finishConnect(cfg, "privy", entry, entry.signer!, entry.signer!.connect());
    })();
  }
  const ready = clientFor?.url === cfg.ckbRpcUrl ? entries.get(id) : undefined;
  if (ready?.signer) {
    const signer = ready.signer;
    let started: Promise<void>;
    try {
      started = signer.connect();
    } catch (err) {
      started = Promise.reject(err);
    }
    return finishConnect(cfg, id, ready, signer, started);
  }
  return (async () => {
    await discover(cfg);
    const entry = entries.get(id);
    if (!entry) throw new Error("That wallet is not available here.");
    if (!entry.signer) throw new Error(entry.option.note && id === "joyid" ? `${entry.option.note}.` : `${entry.option.name} is not installed in this browser.`);
    return finishConnect(cfg, id, entry, entry.signer, entry.signer.connect());
  })();
}

/** The wallet connected on an earlier visit, without asking anything. Null if it is not connected any more. */
export async function restoreConnectedWallet(cfg: OwnWalletConfig): Promise<ConnectedWallet | null> {
  let pendingPrivy = false;
  try {
    pendingPrivy = privyEnabled() && window.sessionStorage.getItem(PRIVY_PENDING) === "1";
  } catch {
    pendingPrivy = false;
  }
  const saved = readSaved() ?? (pendingPrivy ? { id: "privy", address: "" } : null);
  if (!saved) return null;
  if (saved.id === "privy") {
    // Privy keeps its own sign-in; Salda asks it for the embedded wallet, without any window.
    const bridge = await waitForPrivy(10_000);
    const provider = bridge ? await bridge.current() : null;
    if (!provider) {
      if (!pendingPrivy) forget();
      return null;
    }
    try {
      window.sessionStorage.removeItem(PRIVY_PENDING);
      const entry = await privyEntry(cfg, provider);
      const signer = entry.signer!;
      if (!(await signer.isConnected())) await signer.connect();
      const wallet = await describe(cfg, "privy", entry, signer);
      window.localStorage.setItem(STORAGE, JSON.stringify({ id: "privy", address: wallet.address } satisfies Saved));
      return wallet;
    } catch {
      return null;
    }
  }
  try {
    await discover(cfg);
  } catch {
    return null;
  }
  const entry = entries.get(saved.id);
  // Not (yet) announced by its extension: keep the choice, show it as not connected.
  if (!entry?.signer) return null;
  try {
    if (!(await entry.signer.isConnected())) {
      forget();
      return null;
    }
    const wallet = await describe(cfg, saved.id, entry, entry.signer);
    if (wallet.address !== saved.address) {
      window.localStorage.setItem(STORAGE, JSON.stringify({ id: saved.id, address: wallet.address } satisfies Saved));
    }
    return wallet;
  } catch {
    return null;
  }
}

/** Forget the connected wallet (and sign out of JoyID on this site). */
export async function disconnectWallet(): Promise<void> {
  const saved = readSaved();
  forget();
  if (saved?.id === "privy") {
    const bridge = await waitForPrivy(3_000);
    await bridge?.logout().catch(() => undefined);
    entries.delete("privy");
    return;
  }
  const signer = saved ? entries.get(saved.id)?.signer : null;
  await signer?.disconnect().catch(() => undefined);
}

// ---------- Balance and amounts ----------

/** Plain CKB the connected wallet holds (no type script, no data), in shannons, read from the public CKB node. */
export function externalBalance(cfg: OwnWalletConfig, w: ConnectedWallet): Promise<bigint> {
  return ownBalance(cfg, w.lock);
}

/**
 * How much of the wallet can go into a channel, in whole CKB (shannons): from
 * the LSP's minimum up to the balance less 70 CKB kept back for change and the
 * fee. Null when the balance is too low.
 */
export function fundingRange(cfg: OwnWalletConfig, balance: bigint): { min: bigint; max: bigint } | null {
  const min = ((BigInt(cfg.wallet.minFunding) + CKB - 1n) / CKB) * CKB;
  if (balance <= RESERVE) return null;
  const max = ((balance - RESERVE) / CKB) * CKB;
  return max >= min ? { min, max } : null;
}

// ---------- Funding the channel ----------

/** The terms this wallet funds a channel under: its lock, its cell deps plus the LSP's, a fee rate sized for its signature. */
function externalTerms(cfg: OwnWalletConfig, w: ConnectedWallet, amount: bigint): FundingTerms {
  const key = (d: SdkCellDep) => `${d.out_point.tx_hash.toLowerCase()}:${BigInt(d.out_point.index)}:${d.dep_type}`;
  const deps: SdkCellDep[] = [];
  // The LSP's own inputs use the default lock, so its dep group is always there too.
  for (const d of [...w.cellDeps, cfg.wallet.defaultLockDep]) if (!deps.some((x) => key(x) === key(d))) deps.push(d);
  return fundingTerms(cfg, w.lock, amount, { cellDeps: deps, fundingFeeRate: FUNDING_FEE_RATE });
}

/** A transaction's size as the network charges for it (serialized, plus 4 bytes in the block). */
const blockSize = (tx: ccc.Transaction) => tx.toBytes().length + 4;

/** A secp256k1 WitnessArgs with its 65-byte signature: what the LSP adds for its own inputs. */
const LSP_WITNESS_BYTES = 85;

/**
 * The size the network will charge for once every signature is in: this
 * wallet's witness at `position` of `walletBytes`, and the LSP's (first input
 * at `lspPosition`, if any) at least a secp256k1 one, since the LSP signs after
 * this wallet does.
 */
function finalSize(tx: ccc.Transaction, position: number, walletBytes: number, lspPosition: number | undefined): number {
  const sized = tx.clone();
  const pad = (i: number, bytes: number) => {
    while (sized.witnesses.length <= i) sized.witnesses.push("0x");
    sized.witnesses[i] = ccc.hexFrom(new Uint8Array(bytes));
  };
  pad(position, walletBytes);
  if (lspPosition !== undefined) {
    const current = ccc.bytesFrom(sized.witnesses[lspPosition] ?? "0x").length;
    pad(lspPosition, Math.max(current, LSP_WITNESS_BYTES));
  }
  return blockSize(sized);
}

/**
 * The connected wallet as fiber-lsp-sdk's FundingWallet for openOwnChannel.
 *
 * verifyFunding checks the LSP-built transaction exactly as the built-in key
 * does (own-wallet.ts checkFunding, with this wallet's lock and cell deps) and
 * that its fee meets the network minimum once this wallet's larger signature
 * is in. signFundingTransaction asks the wallet to sign its own inputs and
 * returns the same raw transaction with only that witness changed.
 *
 * onStage("signing") is called just before the wallet is asked. If it returns
 * a promise, the wallet is asked only once that settles (a rejection cancels):
 * resolve it from an "Approve in <wallet>" click so JoyID's window opens from a
 * user gesture. Everything the wallet needs is read from the chain beforehand.
 */
export function externalFundingWallet(
  cfg: OwnWalletConfig,
  w: ConnectedWallet,
  amount: bigint,
  onStage?: (s: FundingStage) => void | Promise<void>
): FundingWallet {
  const kind = lockKind(w.lock);
  if (!kind) throw new Error(`${w.name}'s account type cannot fund a channel yet.`);
  const expected = externalTerms(cfg, w, amount);
  const client = cccClient(cfg);
  const lock = JsonRpcTransformers.scriptTo(w.lock as unknown as Parameters<typeof JsonRpcTransformers.scriptTo>[0]);
  let approved: { hash: string; position: number; lspPosition: number | undefined; fee: bigint } | null = null;

  const signerOf = (): ccc.Signer => {
    const signer = entries.get(w.id)?.signer;
    if (!signer) throw new Error(`${w.name} is not connected any more. Connect it again.`);
    return signer;
  };
  const fail = (why: string): never => {
    throw new Error(`The channel's funding was refused: ${why}`);
  };

  return {
    async getFundingTerms() {
      return expected;
    },

    async verifyFunding(tx: Transaction, terms: FundingTerms) {
      approved = null;
      await onStage?.("checking");
      const signer = signerOf();
      // The wallet must still be on the same account, or it would sign nothing.
      let current: ccc.Address;
      try {
        if (!(await signer.isConnected())) throw new Error("Not connected");
        current = await signer.getRecommendedAddressObj();
      } catch (err) {
        throw walletError(err, w.name);
      }
      if (!current.script.eq(lock)) {
        throw new Error(`${w.name} switched to another account. Switch back to ${w.address.slice(0, 12)}…, or connect again.`);
      }
      if (terms.fundingFeeRate !== expected.fundingFeeRate || terms.closeFeeRate !== expected.closeFeeRate || terms.maxFundingFee !== expected.maxFundingFee) {
        fail("the terms changed");
      }
      const checked = await checkFunding(cfg, w.lock, expected, tx, terms);
      const position = checked.walletInputs[0];
      if (position === undefined) return fail("none of the money comes from your wallet");

      // The network's minimum fee (1,000 shannons per 1,000 bytes) for the
      // transaction as it will be sent, with this wallet's signature in place.
      // checkFunding allows only this wallet's and the LSP's inputs: the first other one is the LSP's.
      const ccTx = toCccTransaction(tx);
      const lspPosition = tx.inputs.findIndex((_, i) => !checked.walletInputs.includes(i));
      const lsp = lspPosition < 0 ? undefined : lspPosition;
      if (checked.fee < BigInt(finalSize(ccTx, position, SIGNED_WITNESS_BYTES[kind], lsp))) {
        fail("the network fee is too low for this wallet's signature");
      }

      // Read the inputs into the client's cache now, so signing reaches the
      // wallet without waiting on the network (and inside the user's click).
      await Promise.all(tx.inputs.map((i) => client.getCell(JsonRpcTransformers.outPointTo(i.previous_output as never))));

      approved = { hash: ccTx.hash(), position, lspPosition: lsp, fee: checked.fee };
      return checked.inputs;
    },

    async signFundingTransaction(transaction: Transaction) {
      if (!approved) throw new Error("Check the funding transaction first");
      const tx = toCccTransaction(transaction);
      const raw = tx.hash();
      if (raw !== approved.hash) throw new Error("The funding transaction changed after it was checked.");
      const { position } = approved;
      const signer = signerOf();

      await onStage?.("signing");

      // The witness the wallet signs over. Omnilock and secp256k1 signers sign
      // the placeholder already in place, so it must have the final size; JoyID
      // sets its own.
      if (kind === "omnilock") await tx.prepareSighashAllWitness(lock, 85, client);
      else if (kind === "secp") await tx.prepareSighashAllWitness(lock, 65, client);

      let signed: ccc.Transaction;
      try {
        signed = await signer.signOnlyTransaction(tx);
      } catch (err) {
        throw walletError(err, w.name);
      }

      if (signed.hash() !== raw) throw new Error(`${w.name} changed the transaction, so it was not sent.`);
      const before = transaction.witnesses;
      const after = signed.witnesses as `0x${string}`[];
      if (after.length !== Math.max(before.length, position + 1)) throw new Error(`${w.name} changed the transaction, so it was not sent.`);
      for (let i = 0; i < after.length; i++) {
        if (i !== position && after[i] !== (before[i] ?? "0x")) throw new Error(`${w.name} changed the transaction, so it was not sent.`);
      }
      const witness = after[position];
      if (!witness || witness === before[position]) throw new Error(`${w.name} did not sign the transaction.`);
      // The fee must still meet the network's minimum with the real signature in.
      if (approved.fee < BigInt(finalSize(signed, position, ccc.bytesFrom(witness).length, approved.lspPosition))) {
        throw new Error(`${w.name}'s signature is larger than the fee allows, so it was not sent. Try again, or use another wallet.`);
      }

      await onStage?.("submitted");
      return { ...transaction, witnesses: after };
    },
  };
}
