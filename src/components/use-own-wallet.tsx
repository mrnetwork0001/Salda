"use client";

// One session of the sender's own wallet for the whole app, so the wallet
// section and Send money see the same channel. See own-wallet.ts.

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { ConnectedWallet, FundingStage, WalletOption } from "./connect-wallet";
import {
  askForStarterCkb,
  channelAmount,
  createOwnKey,
  currentChannel,
  hasOwnKey,
  loadSdk,
  openOwnChannel,
  ownBalance,
  ownKey,
  payFromOwn,
  registerSession,
  resetChannelStore,
  startSession,
  waitForPayment,
  type ChannelInfo,
  type OwnSession,
  type OwnWalletConfig,
  type OwnWalletStatus,
  type PaymentInfo,
} from "./own-wallet";

/** Where the "open my channel from my wallet" dialog is: null when it is not in use. */
export type FundStage = null | "review" | FundingStage | "chain" | "done";

/** The wallet that put the money into the current channel, when it was a connected one. */
export interface ChannelFunder {
  name: string;
  icon: string;
  address: string;
}

type ConnectModule = typeof import("./connect-wallet");
let connectModule: Promise<ConnectModule> | null = null;
/** The wallet libraries load only when someone uses them. */
const loadConnect = () => (connectModule ??= import("./connect-wallet"));

/** Same key connect-wallet.ts keeps the chosen wallet under. */
const EXTERNAL_STORAGE = "salda.own.external";
const FUNDER_STORAGE = "salda.own.funder";

function readFunder(): ChannelFunder | null {
  try {
    const v = JSON.parse(window.localStorage.getItem(FUNDER_STORAGE) ?? "null") as ChannelFunder | null;
    return v && typeof v.name === "string" && typeof v.address === "string" ? v : null;
  } catch {
    return null;
  }
}

function writeFunder(v: ChannelFunder | null): void {
  try {
    if (v) window.localStorage.setItem(FUNDER_STORAGE, JSON.stringify(v));
    else window.localStorage.removeItem(FUNDER_STORAGE);
  } catch {
    /* storage blocked: the funder line is only a hint */
  }
}

export interface OwnWallet {
  /** off: no LSP here; none: no wallet in this browser yet; retry: it exists but did not open; ready: open. */
  phase: "loading" | "off" | "none" | "retry" | "ready";
  reason?: string;
  cfg?: OwnWalletConfig;
  address?: string;
  /** Plain CKB on chain, in shannons; null until read. */
  balance: bigint | null;
  channel: ChannelInfo | null;
  payments: PaymentInfo[];
  busy: string | null;
  error: string | null;
  starterTx: string | null;
  /** Money the channel can send now, in shannons (0 until it is ready). */
  spendable: bigint;
  create(): Promise<void>;
  getStarter(): Promise<void>;
  open(): Promise<void>;
  /** Pay an invoice from the channel; with `wait`, until it completes. */
  pay(invoice: string, amount: bigint, maxFee: bigint, wait: boolean): Promise<PaymentInfo>;
  refresh(): Promise<void>;
  /** Open an existing wallet again after it failed to open. */
  retry(): Promise<void>;
  /**
   * When a channel opening was lost before it was funded (the LSP no longer knows it)
   * and the wallet's CKB is all still on chain: forget it and start the channel again.
   */
  canStartOver: boolean;
  startOver(): Promise<void>;
  clearError(): void;

  // ---------- A wallet the sender already has (JoyID, MetaMask, ...) funds the channel ----------
  /** The connected wallet, restored silently on load; null when none. */
  external: ConnectedWallet | null;
  /** Its plain CKB in shannons; null until read. */
  externalBalance: bigint | null;
  /** What it can put into a channel (shannons, whole CKB); null when it holds too little. */
  externalRange: { min: bigint; max: bigint } | null;
  externalStarterTx: string | null;
  walletOptions: WalletOption[];
  /** The connected wallet that funded the current channel, if this browser knows. */
  funder: ChannelFunder | null;
  loadWalletOptions(): Promise<void>;
  /** Call straight from a click: JoyID opens its window from it. */
  connect(id: string): Promise<void>;
  disconnect(): Promise<void>;
  fundStage: FundStage;
  /**
   * The funding transaction is checked and waits for the sender's click before the
   * wallet is asked, so the wallet's window opens from a user gesture (JoyID needs one).
   */
  awaitingApproval: boolean;
  /** Call from that click: the wallet opens and asks for its signature. */
  approveSigning(): void;
  /** Stop before the wallet is asked; nothing is signed. */
  cancelSigning(): void;
  /** Show the amount screen (clears an old error). */
  reviewFunding(): void;
  /** Done with the dialog; ignored while an opening is still running. */
  endFunding(): void;
  openFromExternal(amount: bigint): Promise<void>;
  getStarterForExternal(): Promise<void>;
}

const Ctx = createContext<OwnWallet | null>(null);

/** Privy (email or Google sign-in) is loaded only when the wallet picker opens or a Privy wallet is to be restored. */
const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
const PrivyHost = dynamic(() => import("./privy-bridge"), { ssr: false });

function privyRemembered(): boolean {
  try {
    const saved = JSON.parse(window.localStorage.getItem("salda.own.external") ?? "null") as { id?: string } | null;
    return saved?.id === "privy" || window.sessionStorage.getItem("salda.own.privy-pending") === "1";
  } catch {
    return false;
  }
}

export function useOwnWallet(): OwnWallet {
  const v = useContext(Ctx);
  if (!v) throw new Error("useOwnWallet outside OwnWalletProvider");
  return v;
}

/** The error in plain words: the SDK's transport messages mean Salda's network did not answer in time. */
const message = (err: unknown) => {
  const text = err instanceof Error ? err.message : String(err);
  if (/^RPC request (was interrupted|failed)/.test(text)) return "Salda's network did not answer in time. Please try again.";
  return text;
};

export function OwnWalletProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<OwnWallet["phase"]>("loading");
  const [reason, setReason] = useState<string>();
  const [cfg, setCfg] = useState<OwnWalletConfig>();
  const [address, setAddress] = useState<string>();
  const [balance, setBalance] = useState<bigint | null>(null);
  const [channel, setChannel] = useState<ChannelInfo | null>(null);
  const [payments, setPayments] = useState<PaymentInfo[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starterTx, setStarterTx] = useState<string | null>(null);
  const session = useRef<OwnSession | null>(null);
  const unsubscribe = useRef<(() => void)[]>([]);

  const [external, setExternal] = useState<ConnectedWallet | null>(null);
  const [externalBal, setExternalBal] = useState<bigint | null>(null);
  const [externalRange, setExternalRange] = useState<{ min: bigint; max: bigint } | null>(null);
  const [externalStarterTx, setExternalStarterTx] = useState<string | null>(null);
  const [walletOptions, setWalletOptions] = useState<WalletOption[]>([]);
  const [funder, setFunder] = useState<ChannelFunder | null>(null);
  const [fundStage, setFundStage] = useState<FundStage>(null);
  const connectMod = useRef<ConnectModule | null>(null);
  const [privyWanted, setPrivyWanted] = useState(false);
  const funding = useRef(false);
  const approval = useRef<{ resolve: () => void; reject: (err: Error) => void } | null>(null);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const settleApproval = useCallback((err?: Error) => {
    const a = approval.current;
    approval.current = null;
    setAwaitingApproval(false);
    if (a) {
      if (err) a.reject(err);
      else a.resolve();
    }
  }, []);

  const connectLib = useCallback(async () => {
    connectMod.current ??= await loadConnect();
    return connectMod.current;
  }, []);

  const readExternal = useCallback(
    async (c: OwnWalletConfig, w: ConnectedWallet) => {
      const mod = await connectLib();
      const bal = await mod.externalBalance(c, w);
      setExternalBal(bal);
      setExternalRange(mod.fundingRange(c, bal));
    },
    [connectLib]
  );

  const readChannels = useCallback(async () => {
    const client = session.current?.client;
    if (!client) return;
    setChannel(currentChannel(await client.listChannels()));
    setPayments((await client.listPayments()).sort((a, b) => b.version - a.version));
  }, []);

  const readBalance = useCallback(async () => {
    const s = session.current;
    if (!s) return;
    setBalance(await ownBalance(s.cfg, s.key.lock));
  }, []);

  const listen = useCallback(async () => {
    const client = session.current?.client;
    if (!client || unsubscribe.current.length) return;
    const { FiberLspEvent } = await loadSdk();
    const update = () => void readChannels().catch(() => undefined);
    unsubscribe.current = [
      client.on(FiberLspEvent.ChannelChanged, update),
      client.on(FiberLspEvent.BalanceChanged, update),
      client.on(FiberLspEvent.PaymentChanged, update),
    ];
    await readChannels();
  }, [readChannels]);

  const open = useCallback(
    async (c: OwnWalletConfig) => {
      const s = await startSession(c);
      session.current = s;
      setAddress(s.key.address);
      // Ready once the channel has been read, so nothing offers to pay from a channel not yet known.
      await Promise.all([readBalance().catch(() => undefined), listen()]);
      setPhase("ready");
    },
    [listen, readBalance]
  );

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const status = (await (await fetch("/api/lsp")).json()) as OwnWalletStatus;
        if (!live) return;
        if (!status.enabled) {
          setReason(status.reason);
          setPhase("off");
          return;
        }
        setCfg(status);
        setFunder(readFunder());
        // A wallet connected on an earlier visit comes back without asking; it never blocks the rest.
        const privyBack = !!PRIVY_APP_ID && privyRemembered();
        if (privyBack) setPrivyWanted(true);
        if (window.localStorage.getItem(EXTERNAL_STORAGE) || privyBack) {
          void (async () => {
            try {
              const mod = await connectLib();
              const w = await mod.restoreConnectedWallet(status);
              if (!live) return;
              setExternal(w);
              if (w) await readExternal(status, w);
            } catch {
              /* not connected any more: the connect button is there */
            }
          })();
        }
        if (!hasOwnKey()) {
          setPhase("none");
          return;
        }
        try {
          await open(status);
        } catch (err) {
          // The wallet exists but did not open (the LSP or the chain did not answer): offer to try again.
          if (live) {
            setError(message(err));
            setPhase("retry");
          }
          // What the wallet holds on chain decides whether starting over is safe.
          try {
            const k = await ownKey(status);
            if (live) {
              setAddress(k.address);
              setBalance(await ownBalance(status, k.lock));
            }
          } catch {
            /* the chain did not answer either */
          }
        }
      } catch (err) {
        if (live) {
          setReason(message(err));
          setPhase("off");
        }
      }
    })();
    return () => {
      live = false;
      unsubscribe.current.forEach((stop) => stop());
      unsubscribe.current = [];
    };
  }, [open, connectLib, readExternal]);

  // While money is on its way on chain (starter CKB, a channel opening), look again every 8 seconds.
  // (A channel funded from a connected wallet leaves this browser's own key empty: nothing to wait for then.)
  const waiting = phase === "ready" && (!channel?.ready || (balance === 0n && !funder));
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => {
      void readBalance().catch(() => undefined);
      void readChannels().catch(() => undefined);
    }, 8000);
    return () => clearInterval(t);
  }, [waiting, readBalance, readChannels]);

  // The connected wallet's balance: looked at again while a channel opening is on its way, or while there
  // is no channel and too little CKB to open one (starter CKB or a faucet drop may still be confirming,
  // even after a reload).
  const externalWaiting =
    !!external &&
    !!cfg &&
    ((fundStage !== null && fundStage !== "done") || (!channel && !externalRange));
  useEffect(() => {
    if (!externalWaiting || !external || !cfg) return;
    const t = setInterval(() => void readExternal(cfg, external).catch(() => undefined), 8000);
    return () => clearInterval(t);
  }, [externalWaiting, external, cfg, readExternal]);

  // The opening was handed to the chain; it is done once the SDK sees the channel ready.
  useEffect(() => {
    if (channel?.ready && (fundStage === "chain" || fundStage === "submitted") && !funding.current) setFundStage("done");
  }, [channel?.ready, fundStage]);

  const run = useCallback(async <T,>(label: string, fn: () => Promise<T>): Promise<T> => {
    setBusy(label);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(message(err));
      throw err;
    } finally {
      setBusy(null);
    }
  }, []);

  const value: OwnWallet = {
    phase,
    reason,
    cfg,
    address,
    balance,
    channel,
    payments,
    busy,
    error,
    starterTx,
    spendable: channel?.ready ? channel.localBalance : 0n,
    canStartOver:
      phase === "retry" && /not found/i.test(error ?? "") && !!cfg && balance !== null && balance >= BigInt(cfg.wallet.minFunding),
    startOver: () =>
      run("Starting over", async () => {
        if (!cfg) throw new Error("Own wallets are not available here.");
        await resetChannelStore(cfg);
        writeFunder(null);
        setFunder(null);
        setChannel(null);
        setPayments([]);
        await open(cfg);
      }),
    clearError: () => setError(null),
    retry: () =>
      run("Opening your wallet", async () => {
        if (!cfg) throw new Error("Own wallets are not available here.");
        await open(cfg);
      }),
    refresh: async () => {
      await Promise.all([readBalance(), readChannels(), cfg && external ? readExternal(cfg, external) : undefined]);
    },
    create: () =>
      run("Making your wallet", async () => {
        if (!cfg) throw new Error("Own wallets are not available here.");
        createOwnKey();
        await open(cfg);
      }),
    getStarter: () =>
      run("Asking for test CKB", async () => {
        if (!address) throw new Error("Make your wallet first.");
        const { txHash } = await askForStarterCkb(address);
        setStarterTx(txHash);
      }),
    open: () =>
      run("Opening your channel", async () => {
        const s = session.current;
        if (!s) throw new Error("Make your wallet first.");
        await registerSession(s);
        await listen();
        const bal = await ownBalance(s.cfg, s.key.lock);
        setBalance(bal);
        const amount = channelAmount(s.cfg, bal);
        if (!amount) throw new Error("Your wallet needs more test CKB to open a channel.");
        writeFunder(null);
        setFunder(null);
        let result = await openOwnChannel(s, amount);
        // The SDK asks for the wallet again when it resumes an opening; one more pass finishes it.
        if (result.needsWallet) result = await openOwnChannel(s, amount);
        setChannel(result);
        await readChannels();
      }),
    pay: (invoice, amount, maxFee, wait) =>
      run("Paying from your wallet", async () => {
        const s = session.current;
        const ch = channel;
        if (!s || !ch?.ready || !ch.channelId) throw new Error("Your own channel is not ready yet.");
        const p = await payFromOwn(s, ch.channelId, invoice, amount, maxFee);
        const done = wait && p.paymentHash ? await waitForPayment(s, p.paymentHash) : p;
        await readChannels();
        return done;
      }),

    external,
    externalBalance: externalBal,
    externalRange,
    externalStarterTx,
    walletOptions,
    funder,
    fundStage,
    awaitingApproval,
    approveSigning: () => settleApproval(),
    cancelSigning: () => settleApproval(new Error("You stopped before signing. Nothing left your wallet.")),
    loadWalletOptions: async () => {
      if (!cfg) return;
      if (PRIVY_APP_ID) setPrivyWanted(true);
      const mod = await connectLib();
      setWalletOptions(await mod.listWalletOptions(cfg));
    },
    connect: (id) =>
      run("Connecting your wallet", async () => {
        if (!cfg) throw new Error("Own wallets are not available here.");
        // No await before the wallet's call: JoyID must open its window inside the click.
        const mod = connectMod.current ?? (await connectLib());
        const w = await mod.connectWallet(cfg, id);
        setExternal(w);
        setExternalBal(null);
        setExternalRange(null);
        setExternalStarterTx(null);
        await readExternal(cfg, w).catch(() => undefined);
      }),
    disconnect: () =>
      run("Disconnecting your wallet", async () => {
        const mod = await connectLib();
        await mod.disconnectWallet();
        setExternal(null);
        setExternalBal(null);
        setExternalRange(null);
        setExternalStarterTx(null);
        if (!funding.current) setFundStage(null);
      }),
    reviewFunding: () => {
      if (funding.current) return;
      setError(null);
      setFundStage("review");
      if (cfg && external) void readExternal(cfg, external).catch(() => undefined);
    },
    endFunding: () => {
      if (funding.current) return;
      setFundStage(null);
    },
    getStarterForExternal: () =>
      run("Sending test CKB to your wallet", async () => {
        if (!external) throw new Error("Connect a wallet first.");
        const { txHash } = await askForStarterCkb(external.address);
        setExternalStarterTx(txHash);
      }),
    openFromExternal: (amount) =>
      run("Opening from your wallet", async () => {
        const c = cfg;
        const w = external;
        if (!c) throw new Error("Own wallets are not available here.");
        if (!w) throw new Error("Connect a wallet first.");
        if (funding.current) throw new Error("A channel is already opening.");
        funding.current = true;
        setFundStage("checking");
        try {
          // The channel's identity still lives in this browser: make its key if there is none yet.
          if (!session.current) {
            createOwnKey();
            await open(c);
          }
          const s = session.current as OwnSession | null;
          if (!s) throw new Error("Your wallet did not open.");
          await registerSession(s);
          await listen();
          const mod = await connectLib();
          const wallet = () =>
            mod.externalFundingWallet(c, w, amount, (stage) => {
              setFundStage(stage);
              if (stage !== "signing") return;
              // Hold the wallet back until the sender clicks "Sign with ..." in the dialog.
              return new Promise<void>((resolve, reject) => {
                approval.current = { resolve, reject };
                setAwaitingApproval(true);
              });
            });
          const record = { name: w.name, icon: w.icon, address: w.address };
          writeFunder(record);
          setFunder(record);
          let result = await openOwnChannel(s, amount, wallet());
          // The SDK asks for the wallet again when it resumes an opening; one more pass finishes it.
          if (result.needsWallet) result = await openOwnChannel(s, amount, wallet());
          setChannel(result);
          await readChannels().catch(() => undefined);
          setFundStage(result.ready ? "done" : "chain");
          void readExternal(c, w).catch(() => undefined);
        } catch (err) {
          // Nothing opened (refused before signing, wallet said no): this wallet did not fund a channel.
          const client = session.current?.client;
          const left = client ? await client.listChannels().then(currentChannel, () => null) : null;
          if (!left) {
            writeFunder(null);
            setFunder(null);
          }
          throw err;
        } finally {
          settleApproval(new Error("The channel opening stopped."));
          funding.current = false;
        }
      }),
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {PRIVY_APP_ID && privyWanted && <PrivyHost appId={PRIVY_APP_ID} />}
    </Ctx.Provider>
  );
}
