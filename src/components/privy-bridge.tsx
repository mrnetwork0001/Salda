"use client";

// Privy sign-in (email or Google) for people without a wallet. Privy makes them an
// embedded Ethereum wallet; Salda drives it like MetaMask, through CCC's Omnilock
// signer, so it can fund a Fiber channel on CKB. This component only bridges
// Privy's React hooks to connect-wallet.ts; it renders nothing of its own besides
// Privy's sign-in window, which is themed in Salda's colours.
//
// Loaded on demand (next/dynamic) so visitors who never open the wallet picker do
// not download Privy.

import { PrivyProvider, useLogin, usePrivy, useWallets } from "@privy-io/react-auth";
import { useEffect, useRef } from "react";
import { registerPrivyBridge, type Eip1193Like } from "./connect-wallet";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function PrivyHost({ appId }: { appId: string }) {
  return (
    <PrivyProvider
      appId={appId}
      config={{
        loginMethods: ["email", "google"],
        appearance: {
          theme: "#FBF9F4",
          accentColor: "#0F6B4F",
          logo: typeof window === "undefined" ? undefined : new URL("/icon.svg", window.location.origin).href,
          landingHeader: "Sign in to Salda",
          loginMessage: "Privy makes a wallet for you. No extension, no seed phrase.",
          showWalletLoginFirst: false,
          walletList: [],
        },
        embeddedWallets: {
          ethereum: { createOnLogin: "users-without-wallets" },
          // Salda's own funding dialog asks before anything is signed.
          showWalletUIs: false,
        },
      }}
    >
      <Registrar />
    </PrivyProvider>
  );
}

function Registrar() {
  const { ready, authenticated, logout } = usePrivy();
  const { wallets } = useWallets();
  const latest = useRef({ ready, authenticated, wallets });
  latest.current = { ready, authenticated, wallets };
  const pending = useRef<{ resolve: (p: Eip1193Like) => void; reject: (e: Error) => void } | null>(null);

  const embeddedProvider = async (timeoutMs: number): Promise<Eip1193Like> => {
    const started = Date.now();
    for (;;) {
      const wallet = latest.current.wallets.find((w) => w.walletClientType === "privy");
      if (wallet) return (await wallet.getEthereumProvider()) as unknown as Eip1193Like;
      if (Date.now() - started > timeoutMs) throw new Error("Privy did not finish making your wallet. Try again.");
      await sleep(250);
    }
  };
  const whenReady = async (timeoutMs: number) => {
    const started = Date.now();
    while (!latest.current.ready) {
      if (Date.now() - started > timeoutMs) throw new Error("Privy is still loading. Try again in a moment.");
      await sleep(100);
    }
  };

  const { login } = useLogin({
    onComplete: () => {
      const p = pending.current;
      pending.current = null;
      if (p) embeddedProvider(20_000).then(p.resolve, p.reject);
    },
    onError: (code) => {
      const p = pending.current;
      pending.current = null;
      p?.reject(new Error(code === "exited_auth_flow" ? "The sign-in window was closed before you finished." : `Privy could not sign you in (${code}).`));
    },
  });
  const loginRef = useRef(login);
  loginRef.current = login;
  const logoutRef = useRef(logout);
  logoutRef.current = logout;

  useEffect(() => {
    registerPrivyBridge({
      async connect() {
        await whenReady(10_000);
        if (latest.current.authenticated) return embeddedProvider(20_000);
        return new Promise<Eip1193Like>((resolve, reject) => {
          pending.current = { resolve, reject };
          loginRef.current();
        });
      },
      async current() {
        try {
          await whenReady(8_000);
        } catch {
          return null;
        }
        if (!latest.current.authenticated) return null;
        return embeddedProvider(8_000).catch(() => null);
      },
      async logout() {
        await logoutRef.current();
      },
    });
    return () => registerPrivyBridge(null);
    // The bridge reads everything through refs, so it is registered once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
