# Salda

**Send money home. Release it when the job is done.**

Salda (from the Italian *saldare*, "to settle") is a consumer payments app for families split across borders, built on **Nervos CKB and Fiber Network** for the *Show Me the Use Case* Fiber Network Product Hackathon. It follows one story: someone in Milan looking after family in Lagos (or, with one switch, someone in Kuala Lumpur looking after family in Surabaya).

- **Hosted demo:** [salda.mrnetwork.tech](https://salda.mrnetwork.tech) — live Fiber testnet nodes (LIVE FIBER badge)
- **Video (2.5 min):** TBD
- **For judges:** [JUDGES.md](JUDGES.md), a two-minute path through the app
- **Screenshot:** TBD

<!-- Replace the line above with: ![Salda, Home screen](docs/screenshot.png) once docs/screenshot.png (Home at 1440px) is added. -->

## What it does

| | What the user does | What Fiber does |
|---|---|---|
| **Send and pay bills** | Sends €4 for Mum's electricity | `new_invoice` → `send_payment` |
| **Daily support** | Streams €5 a day for a month | 30 separate channel payments |
| **Protected payments** | Sets money aside for each stage of the roof; pays the builder on approval; it comes back automatically if the window ends | Hold invoices, `settle_invoice`, `cancel_invoice` |
| **Release key on your device** | The key that pays each stage is made in the sender's browser and never leaves it until they approve | The hold invoice is created from a `payment_hash` the browser sent. The node cannot settle without the preimage. |
| **Trusted checker** | Amaka, a sister in Lagos, opens a no-login link, looks at the work and approves for you | The link carries the release key after the `#`; approval calls `settle_invoice` with it |
| **"Try to take it early"** | The builder presses a button on his page and is refused | `settle_invoice` with a random key fails with `Hash mismatch`; the hold stays `Received` |
| **Mum asks, you pay** | Mum asks for ₦20,000 for electricity with a link; you pay in one tap | An invoice on the recipient's node, paid with `send_payment` |
| **Savings circle (Ajo / Esusu, Arisan)** | All-or-nothing round: the pot pays only when everyone is in | One hold invoice per member |
| **Two corridors** | Europe → Nigeria (EUR → NGN, *Ajo*) or Malaysia → Indonesia (MYR → IDR, *Arisan*) | Same calls; amounts and cast change |
| **Receipts** | Anyone verifies a payment in their browser | `SHA-256(preimage) = payment_hash` |
| **Guided tour** | A "Take the 90-second tour" walk-through of the story (`/app?tour=1`) | |
| **Fiber Inspector** | Shows every JSON-RPC call and the channel balance before and after each action | |

## How it works

```mermaid
flowchart LR
    S["Sender's browser<br/>/app<br/>keeps the release keys"] --> API["/api/salda"]
    C["Checker's phone<br/>/c/{token}#k=key"] --> CAPI["/api/checker"]
    V["Builder's phone<br/>/v/{token}"] --> VAPI["/api/vendor<br/>proof, early claim"]
    M["Mum's phone<br/>/ask, then /q/{id}"] --> QAPI["/api/request"]
    R["Anyone<br/>/r/{id}"] --> RAPI["/api/receipt"]
    API --> GW["gateway.ts<br/>logs every call"]
    CAPI --> GW
    VAPI --> GW
    QAPI --> GW
    RAPI --> DB
    GW --> DB[("JSON store<br/>./data, one file per corridor")]
    GW -->|live| A["fnn: sender node<br/>Milan / Kuala Lumpur"]
    GW -->|live| B["fnn: recipient node<br/>Lagos / Surabaya"]
    GW -->|sim| SIM["sim-network.ts<br/>sender → hub → recipient"]
    A <-->|"payment channel(s),<br/>optionally via a hub"| B
    A -.->|open / close| CKB["Nervos CKB"]
    B -.-> CKB
```

Every Fiber call goes through one function, `gateway.rpc`, which sends it to a real `fnn` node or to the simulator and records it for the Inspector.

A protected stage works like this:

1. **Set aside.** The sender's browser makes a random 32-byte release key and keeps it. It sends Salda only the key's SHA-256 hash. Salda asks the recipient node for a hold invoice with that hash, and the sender node pays it. The recipient node now holds the money but cannot claim it.
2. **Approve and pay.** The sender, or the checker through their link, sends the key. Salda checks it against the hash and passes it to the recipient node with `settle_invoice`. The builder is paid, and the key becomes the receipt's proof of payment.
3. **Or get it back.** Cancelling, or the end of the window, calls `cancel_invoice`. No key is needed.

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

- `http://localhost:3000` — landing page
- `http://localhost:3000/app` — the app. Deep links: `?tab=protected`, `?inspector=1`, `?corridor=my-id` (or `eu-ng`), `?tour=1`
- `/v/<token>` — the builder's no-login page, with photo proof and "Try to take it now"
- `/c/<token>?m=<stage>#k=<key>` — the trusted checker's no-login page
- `/ask` — Mum's page for asking (`?corridor=my-id` to ask in rupiah); `/q/<id>` — the page where a request is paid
- `/r/<id>` — a public, verifiable receipt

To try the vendor or checker page on a phone, open the app through your computer's network address (for example `http://192.168.1.20:3000/app`) so the shared link is reachable.

## Live and simulated modes

The header badge on every screen, and every receipt, says which one you are in.

- **`SALDA_FIBER_MODE=sim`** (default). Requests go to an in-process simulator of three Fiber nodes (sender → hub → recipient) that answers the same JSON-RPC methods with the same field names as `fnn`. No node, channel or coin is involved.
- **`SALDA_FIBER_MODE=live`**. The same requests go over HTTP to real `fnn` nodes. See [docs/FIBER_INTEGRATION.md](docs/FIBER_INTEGRATION.md).

Both modes run one code path ([src/lib/gateway.ts](src/lib/gateway.ts)); only the transport differs.

## What is real and what is not

**Works in this build, in simulated mode and on live Fiber testnet nodes:** instant payments, the daily stream, multi-stage protected payments with a sender-held release key and automatic refund, the vendor link with photo proof and the early-claim attempt, the trusted checker, payment requests, all-or-nothing circle rounds, both corridors, verifiable receipts, the Fiber Inspector, and JSON-file persistence.

**Simulated or not built:**
- **Live mode is verified on two `fnn` v0.10.1 nodes on CKB testnet** over a direct 2,000 CKB channel (funding transaction [`0x24d6cc68…`](https://testnet.explorer.nervos.org/transaction/0x24d6cc68eb303970b650de56e916165829def19cc15fc2ef8351edc01e8038d5)): sends, protected stages (set aside, early claim refused by the node, approve, cancel), the circle, payment requests and the daily stream. A routing hub and stablecoin channels have not been run live yet.
- Cash-out to naira or rupiah, and delivery to real billers. The corridor ends at the recipient's Fiber node.
- Exchange rates are fixed indicative figures (EUR → NGN 1,710; EUR → MYR 4.80; MYR → IDR 4,350), and with CKB channels the EUR/CKB rate is a fixed demo peg.
- No accounts, sign-in or identity checks, so judges can use a hosted link. Anyone who can open the app acts as the sender for sends, the circle and requests. Protected jobs are bound to the device that created them (only it can set stages aside, cancel, or see the builder's and checker's links), and a stage already set aside can only be paid with its release key.
- The release key is made by code Salda's server sends to the browser; a production version would keep it in an installed app or wallet.
- Salda's server runs both the sender and the recipient node. The release key stops Salda from paying out money that is set aside; it does not make the sender's whole balance non-custodial.
- The savings circle, instant payments, the daily stream and payment requests still use secrets made by Salda's server. For the circle, Salda decides when to release the pot.
- The circle demo pays every member's contribution from the one sender node.

## Layout

```
src/app/page.tsx              Landing page
src/app/app/page.tsx          The app (Home, Send, Protected, Circle, Activity)
src/app/v/[token]/            Vendor page, with the early-claim panel
src/app/c/[token]/page.tsx    Trusted checker's page
src/app/ask/page.tsx          Mum's page for asking
src/app/q/[id]/page.tsx       Paying a request
src/app/r/[id]/page.tsx       Public receipt with in-browser verification
src/app/api/                  salda (sender), vendor (+ claim), checker, request, receipt, proof
src/components/               Panels, Inspector, shared UI
src/components/release-keys.ts  Release keys made and kept in the sender's browser
src/lib/gateway.ts            Every RPC call goes through here and is logged
src/lib/sim-network.ts        The simulator
src/lib/payments.ts           Instant payment and hold-invoice primitives
src/lib/escrow.ts             Protected jobs and the trusted checker
src/lib/claim-attempt.ts      The vendor's early-claim attempt
src/lib/requests.ts           Payment requests
src/lib/drip.ts circle.ts     Daily stream and savings circle
src/lib/corridors.ts world.ts Corridors, and one data file per corridor
src/lib/engine.ts             Auto-refunds, payouts, stream ticks, request expiry
src/lib/db.ts                 JSON persistence (./data)
scripts/fiber/                Open channels and smoke-test live nodes
```

## Docs

- [JUDGES.md](JUDGES.md) — a two-minute path for judges
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — how the pieces fit and where trust sits
- [docs/FIBER_INTEGRATION.md](docs/FIBER_INTEGRATION.md) — RPC methods used, running live nodes
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) — the 2.5-minute video
- [docs/SUBMISSION_GTM.md](docs/SUBMISSION_GTM.md) — submission text, market and roadmap
