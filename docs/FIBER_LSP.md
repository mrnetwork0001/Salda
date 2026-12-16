# Fiber LSP: "Your own wallet"

Status: **built and run on CKB testnet (16 Dec 2026).** A sender can keep their money in their own Fiber channel. The channel keys are made and kept in their browser, and the channel can be used for instant sends and protected stages. Guest wallets (Salda's sender node) stay the default for first-time visitors.

## The gap it closes

Without it, Salda's server runs every Fiber node, so a sender's balance that is not set aside sits on a node Salda controls. With it, only the sender's browser signs their channel. Salda's LSP prepares every channel update, and the browser checks it before signing. Salda cannot move the sender's money on its own.

Fiber LSP (Hosted LSP, fnn v0.11) runs one public node plus a private "user node" (tenant) for each customer. [fiber-lsp-sdk](https://github.com/joii2020/fiber-lsp-sdk-ts) 0.1.1 does the wallet side in the browser. It is written in TypeScript, with a Rust signer compiled to WebAssembly.

## What runs

```
browser (keys, SDK) ──HTTPS──▶ Salda /api/lsp/rpc ──▶ salda-lsp (fnn v0.11.0-rc1)
                                                        │ public channel, 3,000 CKB
                                                        ▼
                                                   hub (fnn v0.10.1) ──▶ Lagos / Chinedu
```

- **salda-lsp** (fnn v0.11.0-rc1) runs the LSP service with Biscuit-token auth.
  - It accepts tenant channels of at least 100 CKB and adds 200 CKB of its own to each, so the sender can be paid back (refunds).
  - It has one public 3,000 CKB channel to Salda's hub.
- **Mixed versions work in this direction.** A tenant pays ordinary invoices from the v0.10.1 Lagos and Chinedu nodes, routed through the LSP and the hub. Receiving into a tenant (a hosted invoice) would need v0.11 payers; Salda does not use it.
- **The node's RPC is never public.** The browser talks only to Salda's relay, and the operator token stays on the server.

## The flow in the app

**Your own wallet** tab (sidebar, "Your keys"):

1. **Make my wallet.** The browser makes a CKB key and stores it. The key never leaves the browser.
2. **Send me test CKB.** Salda's gas station sends 1,000 testnet CKB, once per wallet and once per address, under a daily cap. The testnet faucet link is next to it.
3. **Open my channel.**
   - The browser signs a registration proof. Salda's backend registers the tenant with the operator token (at most 3 per wallet).
   - The SDK then opens a channel funded from the browser's own CKB. The browser checks and signs the funding transaction.
   - About 70 CKB stays outside the channel for fees and watchtower claims.

### Or fund it from a wallet you already have

Step 2 has a second path, **Use your own wallet**. **Connect wallet** opens a themed picker:

| Wallet | How it holds CKB |
|---|---|
| JoyID (passkey) | JoyID lock |
| Email or Google, through Privy | Privy makes an Ethereum wallet for the user; its CKB lives under Omnilock |
| MetaMask and other browser wallets (EIP-6963) | Omnilock |
| UTXO Global | its own CKB lock |
| OKX, UniSat (Bitcoin accounts) | Omnilock |

The connected wallet only funds the channel. **Open my channel from <wallet>** shows the amount, the fee and what comes back on close, then asks the wallet for one signature. The channel's own keys are still made in this browser, so every later payment is signed here without a wallet prompt. When the channel closes, the money returns to the connected wallet's address.

How the funding fits fnn rc1:

- fnn accepts any funding lock, so the wallet's lock is the funding and shutdown lock. The browser refuses terms whose locks are not the wallet's own.
- fnn sizes the fee for a 65-byte secp256k1 signature. Connected wallets use a funding fee rate of 4,000 shannons/KB, so larger JoyID or Omnilock witnesses still clear the network minimum.
- The cell deps are the wallet's deps plus the default lock's dep group (the LSP's inputs need it).
- The wallet signs with `signOnlyTransaction`, never `prepareTransaction`, so nothing it adds can change the transaction fnn agreed to.
- JoyID sub-key accounts are refused.

Measured on the hosted demo with an EIP-6963 wallet (the MetaMask path): channel of 500 CKB ready in 81 s with one signature, then a €1 send in 12.2 s with no wallet prompt.

After that, **Send money** and **Protected payments** offer a **Pay from: Your own wallet** choice.

- **Instant send:**
  1. The server creates the invoice on the recipient node.
  2. The browser checks the amount and pays from its channel, with a fee cap (1%, at least 0.1 CKB).
  3. The server waits for the invoice to be Paid, then writes the receipt and queues the delivery (airtime, electricity or bank).
- **Protected stage:**
  1. The browser makes the release key, as before.
  2. The server creates a hold invoice from the hash only, and the browser pays it from its channel.
  3. **Approve and pay** settles it with the key. **Cancel**, or the deadline, cancels the hold, and the money returns to the browser's channel.
- Own-wallet payments do not count against the guest allowance. The receipt and the Inspector mark them "from your own wallet, signed in your browser".

Measured on testnet:

| Action | Time |
|---|---|
| €1 send arrives | 3.2–4.2 s with the browser next to the server; about 12 s over the internet to the hosted demo |
| Stage set aside | about 3 s |
| Release or refund | about 1 s |

Before any caching, a send took about 22 s, because the SDK checks the CKB chain before each step. The browser now caches committed transactions, and live cells for 10 s.

## Two rc1 issues, corrected in the relay

fnn v0.11.0-rc1 and SDK 0.1.1 can deadlock a tenant after a refund. The relay in `src/lib/gateway.ts` corrects two responses before they reach the SDK.

1. **A cancelled hold stays "Inflight" for the tenant.**
   - After the downstream hold is cancelled, the tenant's `get_payment` still says Inflight, while the LSP asks the browser to sign the removal of the in-flight payment (TLC).
   - The SDK refuses: "TLC removed without a locally authorized resolution".
   - Correction: if the operator's view of the same payment hash is Failed with no preimage, the relay reports Failed.
2. **Removed TLCs linger in `list_channels`.**
   - TLCs with status `RemoveAckConfirmed` stay in `pending_tlcs`.
   - The SDK then never marks the payment complete, and blocks the next operation.
   - Correction: the relay drops those entries.

Both corrections only change what the relay reports. The relay never signs, and never changes what the browser signs. They should be removed once a later release candidate fixes the node.

## Code

| File | What it does |
|---|---|
| `src/lib/gateway.ts` | The `lsp` node endpoint (operator token read from a file). `relayTenant`: allowlisted tenant methods, sent with the tenant's own Bearer token; logs writes; applies the two corrections above |
| `src/lib/lsp.ts` | Live configuration for the browser (chain, cell deps, funding limits); tenant registration; the gas station |
| `src/app/api/lsp/route.ts`, `api/lsp/rpc/route.ts` | Configuration, registration and station endpoint; the tenant relay |
| `src/lib/own-sends.ts` | Server half of own-wallet sends and holds: invoices, waiting for Paid or Received, release and refund |
| `src/components/own-wallet.ts` | Browser half: key, cached CKB chain provider, SDK session, signing checks, funding |
| `src/components/connect-wallet.ts` | Connected wallets through CCC (JoyID, EIP-6963, UTXO Global, OKX, UniSat) and Privy: connect, restore, balance, funding terms and signing |
| `src/components/privy-bridge.tsx` | Privy provider (email and Google), loaded only when Privy is chosen; hands its embedded Ethereum wallet to CCC |
| `src/components/wallet-modal.tsx` | The wallet picker and the funding review and progress dialog |
| `src/components/use-own-wallet.tsx`, `own-wallet-panel.tsx` | React state and the "Your own wallet" screen |
| `scripts/vendor-lsp-sdk.mjs` | Serves the SDK as static ES modules from `/vendor/fiber-lsp-sdk` (runs on `predev` and `prebuild`) |
| `scripts/fiber/station.mjs` | Gas station balance and manual sends |

## Running it

```env
FIBER_LSP_RPC_URL=http://127.0.0.1:8267
FIBER_LSP_TOKEN_FILE=/path/to/lsp/operator-token   # or FIBER_LSP_RPC_TOKEN
SALDA_STATION_KEY_FILE=/path/to/station/key         # optional gas station
NEXT_PUBLIC_PRIVY_APP_ID=...                        # optional: the "Email or Google" wallet (build time)
# SALDA_STATION_DROP_CKB=1000  SALDA_STATION_DAY_CKB=20000
```

The LSP node needs:

- `lsp` enabled;
- a Biscuit key pair and an operator token;
- at least one public channel to the hub with spendable balance;
- enough CKB to add 200 CKB to each tenant channel.

Without `FIBER_LSP_RPC_URL`, the tab says it is not available and the rest of the app is unchanged.

## Limits

- **Testnet only.** fnn v0.11.0 is a release candidate. The SDK and the node are pinned to rc1.
- **One browser holds the keys.** There is no backup or export yet, so clearing site data loses the wallet. Never restore an old copy of the signer store: reusing a nonce exposes keys.
- **Salda serves the page that makes the channel keys.** A connected wallet holds the CKB that funds the channel and gets it back on close, but the channel's own keys are still made in the browser. A production version would keep that key logic in an installed app or wallet.
- **The circle, payment requests and the daily stream** still pay from Salda's sender node.
- **The browser must be online** to sign each update. The LSP holds incoming changes until it comes back.

## Sources

- joii2020, "Fiber LSP — The last piece of the puzzle for mobile wallets", Nervos Talk, 2 Dec 2026, and the follow-up of 7 Dec 2026 introducing the TypeScript SDK.
- [fiber-lsp-sdk-ts](https://github.com/joii2020/fiber-lsp-sdk-ts) and its integration guide (`docs/integration.md`); npm `fiber-lsp-sdk` 0.1.1.
- [Fiber releases](https://github.com/nervosnetwork/fiber/releases): v0.11.0-rc1 (27 Nov 2026).
