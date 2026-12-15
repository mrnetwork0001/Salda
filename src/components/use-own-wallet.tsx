"use client";

// One session of the sender's own wallet for the whole app, so the wallet
// section and Send money see the same channel. See own-wallet.ts.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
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
}

const Ctx = createContext<OwnWallet | null>(null);

export function useOwnWallet(): OwnWallet {
  const v = useContext(Ctx);
  if (!v) throw new Error("useOwnWallet outside OwnWalletProvider");
  return v;
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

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
  }, [open]);

  // While money is on its way on chain (starter CKB, a channel opening), look again every 8 seconds.
  const waiting = phase === "ready" && (!channel?.ready || balance === 0n);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => {
      void readBalance().catch(() => undefined);
      void readChannels().catch(() => undefined);
    }, 8000);
    return () => clearInterval(t);
  }, [waiting, readBalance, readChannels]);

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
      await Promise.all([readBalance(), readChannels()]);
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
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
