# Salda

[![track](https://img.shields.io/badge/Fiber%20Network%20Product%20Hackathon-Show%20Me%20the%20Use%20Case-0f6b4f)](#for-the-judges)
[![CI](https://github.com/mrnetwork0001/Salda/actions/workflows/ci.yml/badge.svg)](https://github.com/mrnetwork0001/Salda/actions/workflows/ci.yml)
[![live](https://img.shields.io/badge/LIVE-5%20fnn%20nodes%20on%20CKB%20testnet-1f8a63)](https://salda.mrnetwork.tech)
[![payments](https://img.shields.io/badge/live%20Fiber%20payments-105-1f8a63)](#measured-on-the-hosted-app)
[![early claims](https://img.shields.io/badge/early%20claims%20refused%20by%20the%20node-11%20of%2011-e9a23b)](#measured-on-the-hosted-app)
[![channels](https://img.shields.io/badge/channel%20funding%20on%20chain-5%20of%205-1f8a63)](#check-it-yourself-in-90-seconds)
[![video](https://img.shields.io/badge/demo%20video-2%20min%2053%20s-c4302b)](https://www.youtube.com/watch?v=dBUXfV2xMis)

**Send money home. Release it when the job is done.**

Salda (from the Italian *saldare*, "to settle") is a payments app for families split across borders, built on **Nervos CKB and Fiber Network**. Someone in Milan sends €4 for Mum's electricity in Lagos and it arrives in under a second. They set aside €150 for the builder fixing the family roof, and he is paid only when they, or a sister on site, approve. And the family's savings circle (*Ajo / Esusu* in Nigeria, *Arisan* in Indonesia) pays out only when every member is in.

It runs today on **real Fiber nodes on CKB testnet**, with people using it.

> **What it means for a family.** You live in Milan and the family roof in Lagos needs fixing. You set aside €150 for the first stage. The builder can see the money but cannot take it: the key that releases it was made on your phone, and the Fiber node refuses anything else. Your sister checks the work on site and approves from a link; the builder is paid in about 75 ms. If nobody approves, the money comes back to you on its own.

**[Demo video](https://www.youtube.com/watch?v=dBUXfV2xMis)** · **[Use it now](https://salda.mrnetwork.tech)** · [Guided tour](https://salda.mrnetwork.tech/app?tour=1) · [For judges](JUDGES.md) · [Check every number](#check-it-yourself-in-90-seconds)

| | |
|---|---|
| **Use it now** | [salda.mrnetwork.tech](https://salda.mrnetwork.tech) (no sign-up; the header shows **LIVE FIBER**) |
| **For judges** | [JUDGES.md](JUDGES.md): a two-minute path through the app, and exactly what is real |
| **Demo video** | [Watch on YouTube](https://www.youtube.com/watch?v=dBUXfV2xMis) (2 min 53 s, recorded from the live app) |
| **Built for** | *Show Me the Use Case*, the Fiber Network Product Hackathon |

![Salda's landing page: send money home, release it when the job is done](docs/images/landing.png)

### What only Salda does

- **The builder cannot take the money early, and Salda cannot pay him on its own.** Each stage is a Fiber hold invoice made from a hash. The key that releases it is made in the sender's browser; Salda's server only ever sees its hash. When the builder presses "Try to take it now", the node is asked to release the money with a guessed key and refuses it: 11 of 11 live attempts refused, 0 accepted.
- **Refunds need no key.** If nobody approves before the deadline, the hold is cancelled and the money returns to the sender by itself (4 stages so far).
- **Someone you trust can approve for you.** A sister on site opens a no-login link that carries the key after the `#` and approves; the builder is paid at once (5 checker approvals so far).
- **A savings circle that cannot half-fail.** Every member's share is a hold; the pot is paid only when all are in, otherwise everyone gets their share back (8 rounds paid out, 2 returned in full, none partial).
- **Payments too small for any bank rail.** €4 bills and a €5-a-day stream, one Fiber payment per day: 105 live payments have cost €0.84 in network fees in all.
- **Your own keys, if you want them.** A Fiber channel whose keys stay in your browser, through Salda's Fiber LSP, funded from a wallet you already have.
- **Every payment is checkable by anyone.** Each receipt carries the preimage; anyone's browser can confirm SHA-256(preimage) = payment hash.

### Measured on the hosted app

Read from the live server's data on 18 Dec 2026 at 15:34 UTC by [`scripts/evidence/live-stats.mjs`](scripts/evidence/live-stats.mjs) (read-only); the output is [`docs/evidence/live-stats.json`](docs/evidence/live-stats.json). Live mode only: nothing from the simulator is counted.

| What | Measured |
|---|---|
| Live Fiber payments on CKB testnet, 15–18 Dec 2026 | **105**, from 21 separate browser wallets (our own test runs included) |
| Time to arrive on Salda's channel | **61 ms** median, 77 ms p90, 144 ms slowest, over 92 payments |
| A send home (bills, airtime, support) | **65 ms** median, 74 ms p90, over 33 sends |
| A protected stage, approved and paid to the builder's node (two hops, through the hub) | **77 ms** median, 82 ms slowest, over 10 releases |
| From the sender's own wallet (keys in the browser, through the LSP, over the internet) | **12.5 s** median, over 13 payments |
| Protected stages set aside | **20**, every one with its key made on the sender's device (20 of 20) |
| What happened to them | 12 released on approval, 4 returned at the deadline, 3 cancelled by the sender, 1 still set aside |
| The builder's early claims | **11 of 11 refused by the node** (`Hash mismatch`), 0 accepted, every balance unchanged (counted from the action log, which keeps each wallet's latest 60 actions) |
| Approvals by a trusted checker | **5** |
| Savings-circle rounds | **8 paid out**, 2 returned to every member, 0 partial |
| Family payment requests | **5 made, 5 paid** |
| Network fees across all 105 payments | **€0.84** (testnet CKB) |
| Receipts re-checked from the public API by [`verify-receipts.mjs`](scripts/evidence/verify-receipts.mjs), no keys | **25 of 25** pass: SHA-256(preimage) = payment hash |
| Channel funding transactions on the public CKB testnet, by [`verify-channels.mjs`](scripts/evidence/verify-channels.mjs) | **5 of 5** committed |

### Every Fiber feature it uses

| Fiber feature | What Salda does with it | Where in the code |
|---|---|---|
| **Instant payments**: `new_invoice` on the receiving node, `send_payment`, `get_payment` | Sends, bills, airtime and data, the daily stream, paying a family request | `payInstant` in [`payments.ts`](src/lib/payments.ts); `advanceDrips` in [`drip.ts`](src/lib/drip.ts); `payRequest` in [`requests.ts`](src/lib/requests.ts) |
| **Hold invoices made from a hash only** (`new_invoice` with `payment_hash`, no preimage) | Each protected stage. The preimage is made in the sender's browser with Web Crypto | `lockHold` in [`payments.ts`](src/lib/payments.ts), `lockMilestone` in [`escrow.ts`](src/lib/escrow.ts), `createReleaseKey` in [`release-keys.ts`](src/components/release-keys.ts) |
| **`settle_invoice`** with the sender's key | Approve and pay, by the sender or by the checker from a link | `releaseHold` in [`payments.ts`](src/lib/payments.ts); `releaseMilestone`, `checkerApprove` in [`escrow.ts`](src/lib/escrow.ts) |
| **`settle_invoice` with a wrong key**, refused | The builder's "Try to take it now": the node itself says no | `attemptEarlyClaim` in [`claim-attempt.ts`](src/lib/claim-attempt.ts) |
| **`cancel_invoice`** | Refund at the deadline or on cancel, with no key; an incomplete circle round returned to everyone | `refundHold` in [`payments.ts`](src/lib/payments.ts), `sweepExpiredMilestones` in [`escrow.ts`](src/lib/escrow.ts), `cancelRound` in [`circle.ts`](src/lib/circle.ts) |
| **`get_invoice`** | Reads a hold back (`Received`: held, not claimable) before and after each step | [`payments.ts`](src/lib/payments.ts), [`claim-attempt.ts`](src/lib/claim-attempt.ts) |
| **Multi-hop routing** through a hub | Protected stages pay the builder's node through Salda's hub, not over a direct channel | `builderNode` in [`gateway.ts`](src/lib/gateway.ts) |
| **Fiber LSP** (fnn v0.11) and `fiber-lsp-sdk` | "Your own wallet": a channel opened and signed in the browser, funded from JoyID, MetaMask, UTXO Global, OKX, UniSat or Privy | `openOwnChannel`, `payFromOwn` in [`own-wallet.ts`](src/components/own-wallet.ts); `relayTenant` in [`gateway.ts`](src/lib/gateway.ts) |
| **`list_channels`, `node_info`** | The channel balance before and after every action, and node status, in the Fiber Inspector | `readBalance`, `assetChannels` in [`gateway.ts`](src/lib/gateway.ts); node status in [`views.ts`](src/lib/views.ts) |
| **The preimage as proof of payment** | Public receipts that verify themselves in any browser | [`src/app/r/[id]/page.tsx`](src/app/r/%5Bid%5D/page.tsx) |
| **UDT (stablecoin) channels** | Mainnet settles in a stablecoin channel: `SALDA_ASSET=UDT` with `SALDA_UDT_TYPE_SCRIPT` | [`money.ts`](src/lib/money.ts) |

Every call goes through one function, `rpc` in [`gateway.ts`](src/lib/gateway.ts), which also logs it for the Inspector, so what the Inspector shows is what the nodes were sent and answered.

### Check it yourself in 90 seconds

1. Open **[https://salda.mrnetwork.tech/app?tour=1](https://salda.mrnetwork.tech/app?tour=1)**: no sign-up, no wallet. Set aside €150 for the roof, press **Open vendor view** → **Try to take it now**: the node refuses and nothing moves. Then approve, and verify the receipt in your browser.
2. Run `node scripts/evidence/verify-receipts.mjs`: it fetches 25 receipts from the public site and checks SHA-256(preimage) = payment hash for each.
3. Run `node scripts/evidence/verify-channels.mjs`: it reads each channel's funding transaction from the public CKB testnet RPC.

Both scripts need Node 18+ and nothing else: no keys, no install. [CI](.github/workflows/ci.yml) runs them every day, and builds the app on every push.

### For the judges

| Judged on | Where to see it |
|---|---|
| **A user-facing product, not infrastructure** | A consumer app for diaspora families: [the hosted app](https://salda.mrnetwork.tech), [the screenshots](#what-salda-does), the [video](https://www.youtube.com/watch?v=dBUXfV2xMis). The builder, the checker and Mum each get a no-login page of their own |
| **UX and user friendliness** | No sign-up, plain words on every main screen ("set aside", "approve and pay", "proof of payment"); Fiber details only in the Inspector and on receipts; a [guided tour](https://salda.mrnetwork.tech/app?tour=1) |
| **Real Fiber integration** | Five live `fnn` nodes, [every Fiber feature it uses](#every-fiber-feature-it-uses) with the code that uses it, [105 live payments measured](#measured-on-the-hosted-app), the early claim refused by the node 11 of 11 times |
| **Market viability** | [The problem](#the-problem), [traction](#traction) (18+ people shown it on testnet; users in Europe waiting for Salda on mainnet), [business model and path to mainnet](#business-model-and-path-to-mainnet), [docs/SUBMISSION_GTM.md](docs/SUBMISSION_GTM.md) |
| **Functional demo, hosted UI and video** | [https://salda.mrnetwork.tech](https://salda.mrnetwork.tech), the [video](https://www.youtube.com/watch?v=dBUXfV2xMis), [JUDGES.md](JUDGES.md) (a two-minute path, and exactly what is real and what is testnet) |

---

## Status

Everything below is built, deployed and running on live Fiber testnet nodes. The demo video is on [YouTube](https://www.youtube.com/watch?v=dBUXfV2xMis).

| | Status |
|---|---|
| Consumer app: send, bills, daily support, protected payments, savings circle, payment requests, receipts | ✅ Live |
| Five Fiber nodes on CKB testnet (sender, routing hub, recipient, the builder's node, a Fiber LSP) | ✅ Live, open channels |
| Release keys made and kept on the sender's device | ✅ Live |
| Your own wallet: a Fiber channel signed only in your browser, through Salda's LSP | ✅ Live |
| Connect a wallet you already have (JoyID, MetaMask, Rabby, UTXO Global, OKX, UniSat, or email / Google through Privy) | ✅ Live, tested with an EIP-6963 wallet and Rabby |
| Two corridors: Europe → Nigeria and Malaysia → Indonesia | ✅ Live |
| Live exchange rates (ExchangeRate-API), with the source and time shown in the app | ✅ Live |
| Nigerian airtime and data top-ups (ClubKonnect, live account, capped) | ✅ Connected |
| Electricity tokens (VTpass) | ✅ Connected, provider's test mode |
| Hosted at salda.mrnetwork.tech, with the nodes as services | ✅ Live |
| Users trying it, feedback collected | ✅ 18+ people |
| Demo video | ✅ [On YouTube](https://www.youtube.com/watch?v=dBUXfV2xMis) |

## Traction

- **People have used it.** We have shown Salda running on Fiber testnet to **more than 18 people** and collected their feedback and suggestions.
- **Users waiting for mainnet.** We have **users in Europe ready to start using Salda as soon as Salda goes live on Fiber mainnet**.
- **A working product, not a mock-up.** Every payment in the hosted app is a real Fiber payment between real `fnn` nodes. Every receipt can be checked by anyone in their own browser, and the Fiber Inspector shows the Fiber calls behind each action, with release keys masked until they are used.

## The problem

1. **Sending small amounts home is expensive.** Sending $200 across borders costs **6.49%** on average, and Sub-Saharan Africa is the most expensive region to send to, at **8.78%** (World Bank Remittance Prices Worldwide, Q1 2025). Fixed minimum fees make €4 for electricity or €5 a day for food impractical.
2. **Money sent for a job is gone before you see the work.** Diaspora families pay builders, landlords and schools at home with no way to hold the money until the job is done. There is no mainstream consumer escrow for this.
3. **Savings circles run on trust and WhatsApp.** *Ajo*, *Esusu* and *Arisan* move a great deal of money between relatives and friends, and one late member stalls the whole round.

The market is large. Nigeria alone received about **$20.9 billion** in remittances in 2024.

## What Salda does

![Home in the app: the balance, the three ways the family is looked after, and the people they are for](docs/images/home.png)
*Home on the hosted app, in live Fiber mode. Every figure comes from real payments on CKB testnet.*

| | What the user does | What Fiber does |
|---|---|---|
| **Send and pay bills** | Sends €4 for Mum's electricity, or airtime and data | `new_invoice` on the recipient node → `send_payment` |
| **Daily support** | Sends €5 a day for a month | One channel payment per day |
| **Protected payments** | Sets money aside for each stage of the roof; the builder is paid on approval; it comes back automatically if the window ends | Hold invoices: `new_invoice` with only a `payment_hash`, then `settle_invoice` or `cancel_invoice` |
| **Release key on your device** | The key that pays each stage is made in your browser and never leaves it until you approve | The node cannot settle the hold without the preimage, and only your browser has it |
| **Trusted checker** | Amaka, a sister in Lagos, opens a no-login link, looks at the roof and approves for you | The key travels in the link after the `#`; approval calls `settle_invoice` with it |
| **The builder tries to take it early** | Chinedu presses "Try to take it now" on his page and is refused | `settle_invoice` with a guessed key fails with `Hash mismatch`; the money stays held |
| **Mum asks, you pay** | Mum asks for ₦20,000 with a link; you pay in one tap | An invoice on the recipient node, paid with `send_payment` |
| **Savings circle** | An all-or-nothing round: the pot pays only when everyone has locked in | One hold invoice per member, settled together or cancelled together |
| **Your own wallet** | A channel whose keys never leave your browser; fund it from Salda's test CKB or from a wallet you already have | Fiber LSP (fnn v0.11) and `fiber-lsp-sdk`: every channel update is signed in the browser |
| **Two corridors** | Europe → Nigeria (EUR → NGN, *Ajo*) or Malaysia → Indonesia (MYR → IDR, *Arisan*) | Same calls; amounts, people and payout partners change |
| **Receipts** | Anyone verifies a payment in their own browser | `SHA-256(preimage) = payment_hash` |
| **Fiber Inspector** | Shows the JSON-RPC calls behind each action and the channel balance before and after it | |

### Protected payments, step by step

![A protected job: the first stage is set aside, with the release key on the sender's device and a checker who can approve](docs/images/protected.png)
*The sender sets €150 aside for the first stage of the roof. The key that pays it is made in their browser; Amaka, a sister in Lagos, can approve from a private link.*

![On the left, the builder tries to take the money early and the node refuses; on the right, the checker approves and the builder is paid in 43 ms](docs/images/builder-and-checker.png)
*Left: the builder presses "Try to take it now" on the no-login builder page. The node checks the guessed key against the lock and refuses; nothing moves. Right: Amaka approves on her phone and the builder is paid in 43 ms.*

## What runs live

Five `fnn` nodes on CKB testnet run as services on Salda's server, joined by real channels:

| Node | Version | Role |
|---|---|---|
| Milan | fnn 0.10.1 | Sender node (Kuala Lumpur in the Indonesia corridor) |
| Salda hub | fnn 0.10.1 | Routing node |
| Lagos | fnn 0.10.1 | Recipient node (Surabaya in the Indonesia corridor) |
| Chinedu's node | fnn 0.10.1 | The builder's node, run by Salda for this demo: protected stages pay it directly |
| Salda LSP | fnn 0.11.0-rc1 | Hosts senders' own channels; the keys stay in their browsers |

| Channel | Funding transaction |
|---|---|
| Milan ↔ Lagos | [`0x24d6cc68…`](https://testnet.explorer.nervos.org/transaction/0x24d6cc68eb303970b650de56e916165829def19cc15fc2ef8351edc01e8038d5) |
| Milan ↔ hub | [`0xdb12d1f7…`](https://testnet.explorer.nervos.org/transaction/0xdb12d1f7941af8d98e9329af470f26bca32ae1cc8a5c3e2532a45f385c5548e4) |
| Hub ↔ Lagos | [`0x16a90a37…`](https://testnet.explorer.nervos.org/transaction/0x16a90a37756fe9d24f5214e44ef09ca5138278d45a57a17e9d76357dadea6b89) |
| Hub ↔ Chinedu | [`0x099c2751…`](https://testnet.explorer.nervos.org/transaction/0x099c2751b6051c1b475b80f1b9d7ed7d11abaa2982a8da092a18483469b4c583) |
| Hub ↔ LSP | [`0x5780962a…`](https://testnet.explorer.nervos.org/transaction/0x5780962a287fd146284d07624144bdceac80f53038b6f1b50bc74d99aa408af8) |

Measured on the hosted app:

| Action | Time |
|---|---|
| A send arrives (Salda's sender node) | about 30–90 ms, usually 60–80 |
| A protected stage is paid to the builder's node | about 75 ms |
| The builder's early claim | refused by the node (`Hash mismatch`); nothing moves |
| A send from your own wallet (keys in the browser, over the internet) | about 12 s |
| Opening your own channel from a connected wallet | about 80 s, one signature, mostly waiting for the CKB chain |

![The Fiber Inspector beside the app, showing the builder's early claim: settle_invoice with a guessed key, the node's Hash mismatch error, and balances unchanged](docs/images/inspector.png)
*The Fiber Inspector, open in the app. The builder's early claim: the `settle_invoice` request with the guessed key, the node's `Hash mismatch` error, and every balance unchanged before and after.*

## What is real, and what is testnet

Every Fiber payment in the hosted app is real: real nodes, real channels and real hold invoices on CKB testnet. What testnet changes is the money itself.

| | On the hosted app today | On mainnet |
|---|---|---|
| Fiber payments, holds, refunds, the early-claim refusal | Real, on testnet nodes | The same calls |
| Money | Testnet CKB, shown in euros at €1 = 1 CKB. Testnet CKB has no market value. | A stablecoin (UDT) channel; `SALDA_ASSET=UDT` is supported in code |
| Exchange rates | Live (ExchangeRate-API) | Live, from the payout partner |
| Airtime and data in Nigeria | Bought through a live ClubKonnect account, capped at ₦1,000 a send and ₦2,000 a day | The same, without the cap |
| Electricity tokens | VTpass in its test mode (a test token) | VTpass live |
| Payout to a Nigerian or Indonesian bank | Not paid out on testnet: the money arrives on the recipient's side and is shown as "Ready to cash out" | A licensed partner (Flutterwave in Nigeria, Xendit in Indonesia; both written in code) |
| Starting balance for visitors | Each browser gets €300 of test money on Salda's sender node, so anyone can try it without a wallet | Your own funded wallet |
| The family, the builder, the circle members | One story (Mum, Chinedu, Amaka) so anyone can try every feature alone. The other circle members are demo members whose shares come from Salda's demo funds | Your own people |
| The builder's node | A real `fnn` node, run by Salda for this demo | The builder's own node, or an LSP |
| Keeping the shared channel usable | When the recipient side holds more than €400, the recipient nodes pay the surplus back to the sender node (`src/lib/recycle.ts`): real Fiber payments made in the background | A cash-out partner takes the money out |
| Landing page animations | Illustrations with example amounts, labelled as such | |

## Where trust sits

- **Protected payments: Salda cannot pay the builder on its own.** The release key for each stage is made and kept in the sender's browser; Salda's server sees only its hash. Refunds need no key, so Salda can always return held money to the sender, but cannot send it anywhere else.
- **Your own wallet: Salda cannot move your channel at all.** The channel's keys are made in your browser and every update is signed there. A wallet you connect only funds the channel, and the money goes back to it when the channel closes.
- **The visitor wallet is hosted.** For visitors without their own wallet, the balance sits on Salda's sender node. That is what makes the demo usable from a link.
- **No accounts or KYC yet.** A licensed partner and identity checks come with mainnet.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#where-trust-sits).

## How it works

```mermaid
flowchart LR
    S["Sender's browser<br/>/app<br/>release keys, own-wallet keys"] --> API["/api/salda"]
    S -->|"own wallet:<br/>signed in the browser"| RELAY["/api/lsp/rpc"]
    C["Checker's phone<br/>/c/{token}#k=key"] --> CAPI["/api/checker"]
    V["Builder's phone<br/>/v/{token}"] --> VAPI["/api/vendor"]
    M["Mum's phone<br/>/ask, /q/{id}"] --> QAPI["/api/request"]
    API --> GW["gateway.ts<br/>every call logged"]
    CAPI --> GW
    VAPI --> GW
    QAPI --> GW
    RELAY --> LSP["fnn 0.11: Salda LSP"]
    GW --> MI["fnn: Milan"]
    GW --> LA["fnn: Lagos"]
    MI <--> HUB["fnn: hub"]
    MI <--> LA
    HUB <--> LA
    HUB <--> CH["fnn: Chinedu"]
    HUB <--> LSP
    LA -.->|"airtime, data,<br/>electricity"| P["ClubKonnect, VTpass"]
```

Every Fiber call goes through one function, `gateway.rpc`, which sends it to a real `fnn` node and records it for the Inspector. A protected stage works like this:

1. **Set aside.** The sender's browser makes a random 32-byte release key and keeps it. It sends Salda only the key's SHA-256 hash. Salda asks the recipient node for a hold invoice with that hash, and the sender node pays it. The recipient node now holds the money but cannot claim it.
2. **Approve and pay.** The sender, or the checker through their link, sends the key. Salda checks it against the hash and passes it to the node with `settle_invoice`. The builder is paid, and the key becomes the receipt's proof of payment.
3. **Or get it back.** Cancelling, or the end of the window, calls `cancel_invoice`. No key is needed.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/FIBER_INTEGRATION.md](docs/FIBER_INTEGRATION.md), [docs/FIBER_LSP.md](docs/FIBER_LSP.md).

## Business model and path to mainnet

- **Fees:** 0.25–0.40% on settled payments, 0.5% on released protected payments (nothing on refunds), and routing fees on Salda's hub.
- **First market:** people in Europe sending money to Nigeria, starting with the users waiting for mainnet. Then Malaysia → Indonesia, already in the app.
- **Wedge:** protected payments. Every job brings a builder or vendor in Nigeria onto Salda, and every circle brings its members.
- **To mainnet:** stablecoin channels, a licensed payout partner per corridor, accounts and KYC tiers, and the release key and wallet logic in an installed app.

Market, unit economics, go-to-market and roadmap: [docs/SUBMISSION_GTM.md](docs/SUBMISSION_GTM.md).

## Run it yourself

```bash
npm install
cp .env.example .env.local
npm run dev
```

- `http://localhost:3000`: landing page. `http://localhost:3000/app`: the app. Deep links: `?tab=protected`, `?inspector=1`, `?corridor=my-id`, `?tour=1`
- `/v/<token>`: the builder's page. `/c/<token>`: the checker's page. `/ask` and `/q/<id>`: payment requests. `/r/<id>`: a public receipt

By default (`SALDA_FIBER_MODE=sim`) the app answers Fiber calls with a built-in simulator of the same JSON-RPC methods, so it runs without nodes. Set `SALDA_FIBER_MODE=live` and the node URLs to use real `fnn` nodes, as the hosted app does. The header badge on every screen and every receipt says which one is running. Live setup: [docs/FIBER_INTEGRATION.md](docs/FIBER_INTEGRATION.md).

## Layout

```
src/app/page.tsx              Landing page
src/app/app/page.tsx          The app (Home, Send, Protected, Circle, Activity, Your own wallet)
src/app/v/[token]/            Builder's page, with the early-claim attempt
src/app/c/[token]/page.tsx    Trusted checker's page
src/app/ask, src/app/q/[id]   Payment requests
src/app/r/[id]/page.tsx       Public receipt, verified in the browser
src/app/api/                  salda, vendor, checker, request, receipt, proof, lsp
src/components/               Panels, Inspector, wallet dialogs, shared UI
src/components/own-wallet.ts, connect-wallet.ts   Own wallet and connected wallets (browser side)
src/lib/gateway.ts            Every Fiber call goes through here and is logged
src/lib/payments.ts, escrow.ts, circle.ts, drip.ts, requests.ts   The products
src/lib/deliveries.ts, providers/   Airtime, data, electricity and bank payouts
src/lib/lsp.ts, own-sends.ts  Fiber LSP: registration, test CKB, own-wallet sends
scripts/fiber/                Open channels and smoke-test live nodes
scripts/evidence/             live-stats.mjs (the Measured table), verify-receipts.mjs, verify-channels.mjs
docs/evidence/                Their output
docs/images/                  The screenshots in this README
.github/workflows/ci.yml      Build on every push; the live checks every day
```

## Docs

- [JUDGES.md](JUDGES.md): a two-minute path for judges
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the pieces fit and where trust sits
- [docs/FIBER_INTEGRATION.md](docs/FIBER_INTEGRATION.md): the RPC methods used, running live nodes
- [docs/FIBER_LSP.md](docs/FIBER_LSP.md): your own wallet and connected wallets
- [docs/SUBMISSION_GTM.md](docs/SUBMISSION_GTM.md): submission text, market and roadmap
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md): the demo video's script ([watch it](https://www.youtube.com/watch?v=dBUXfV2xMis))

Sources: World Bank, [Remittance Prices Worldwide, Q1 2025](https://remittanceprices.worldbank.org/sites/default/files/rpw_main_report_and_annex_q125_1_0.pdf) (global average); [South African Reserve Bank, citing RPW Q1 2025](https://www.resbank.co.za/content/dam/sarb/what-we-do/payments-and-settlements/cross-border-payments-conference/documents/paper-cost-patterns-remittance.pdf) (Sub-Saharan Africa); [Nairametrics, citing World Bank data](https://nairametrics.com/2025/07/26/diaspora-remittances-to-nigeria-hit-20-93b-in-2024) (Nigeria, 2024).
