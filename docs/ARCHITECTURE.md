# Salda — Architecture

## Overview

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

One code path serves both modes. `gateway.rpc(node, method, params)` sends a JSON-RPC request either over HTTP to a real node or to the in-process simulator, and records the request, response and duration for the Inspector. The node keys are fixed (`milan`, `lagos`, `hub`); the labels shown in the UI follow the active corridor.

## Building blocks ([src/lib/payments.ts](../src/lib/payments.ts))

| Block | Who makes the secret | Fiber calls |
|---|---|---|
| **Instant payment** | Salda's server, which hands it to the recipient node inside the invoice | `new_invoice` with `payment_preimage` → `send_payment` → `get_payment` until `Success` |
| **Hold payment, sender-held key** | The sender's browser. Salda receives only the SHA-256 hash | `new_invoice` with only `payment_hash` → `send_payment` → `get_invoice` until `Received`; later `settle_invoice` (with the key) or `cancel_invoice` |
| **Hold payment, server-held key** | Salda's server, kept in `db.secrets` until release | Same calls as above |
| **Payment request** | Salda's server, which hands it to the recipient node inside the invoice | `new_invoice` with `payment_preimage` and `expiry` = the request's lifetime; later `send_payment`, or `cancel_invoice` |
| **Early-claim attempt** | Nobody: the recipient node is given a random 32-byte guess | `settle_invoice` with the guess (refused), then `get_invoice` to show the hold is still `Received` |

**Instant payment.** The server generates a preimage, asks the recipient node for an invoice with that preimage (`hash_algorithm: "sha256"`), has the sender node pay it, and polls `get_payment` until `Success`. The preimage is published on the receipt.

**Hold payment.** The recipient node is given only a payment hash. It accepts the incoming payment and holds it (`Received`), but it cannot claim it without the preimage. Later someone either calls `settle_invoice` with the preimage (pay) or `cancel_invoice` (refund). `lockHold(amount, description, windowSec, senderPaymentHash?)` takes an optional hash. With one, Salda stores no secret at all. It checks the hash is `0x` plus 64 hex characters and that no stage, circle lock, receipt, stored secret or simulator invoice already uses it. `releaseHold(hash, preimage?)` checks `sha256(preimage) == hash` before it calls `settle_invoice`.

## Products and flows

| Product or flow | Built from | Notes |
|---|---|---|
| Send, bills | 1 instant payment | |
| Daily support | N instant payments on a timer | Accelerated in the demo: one "day" every 2 s |
| Protected job | 1 hold payment per stage, **sender-held key** | Stages are sequential, so only one is set aside at a time. Each has a window; the sweeper cancels it at the deadline. |
| Trusted checker | The protected job's release path | A no-login link (`/c/{token}?m={stage}#k={key}`) lets someone at home approve and pay a stage for the sender, or say "not yet" with a note. "Not yet" pays and refunds nothing. |
| Early-claim attempt | 1 `settle_invoice` with a random key | The builder presses "Try to take it now" on the vendor page. The recipient node refuses with `Hash mismatch` and the stage stays set aside. One try per stage every 5 s. |
| Payment request ("Mum asks") | 1 ordinary invoice, paid later | Mum asks on `/ask`; the sender pays on `/q/{id}` or from the app. Declining, withdrawing or expiry (24 h default) cancels the invoice. |
| Savings circle (Ajo / Esusu, Arisan) | 1 hold payment per contributor, **server-held key** | Released together when everyone is in, cancelled together at the deadline |

Background work ([engine.ts](../src/lib/engine.ts)) runs on a one-second timer and is also nudged by every API request. It refunds expired stages, pays out or cancels the circle, ticks daily streams and expires payment requests, in every corridor.

### Protected payment with the key on the sender's device

```mermaid
sequenceDiagram
    participant B as Sender's browser
    participant S as Salda server
    participant K as Sender node
    participant L as Recipient node
    B->>B: key = 32 random bytes, kept in localStorage
    B->>S: lock_milestone(hash = sha256(key))
    S->>L: new_invoice(payment_hash)
    S->>K: send_payment(invoice)
    L-->>S: get_invoice: Received (money held)
    Note over L: The node cannot claim it without the key
    alt Sender (or checker) approves
        B->>S: release_milestone(key)
        S->>S: check sha256(key) == hash
        S->>L: settle_invoice(payment_hash, key)
        Note over S: The key is now the receipt's proof of payment
    else Cancel, or the window ends
        S->>L: cancel_invoice(payment_hash) (no key needed)
    end
```

The key is created with `crypto.getRandomValues` in [src/components/release-keys.ts](../src/components/release-keys.ts) and hashed with SHA-256 over its raw bytes, the same convention as `newSecret()` on the server. It is saved under `salda.releaseKeys` in `localStorage` before the request is sent, and forgotten once the stage is paid. Stages locked this way are marked `keyHolder: "sender"`, and `releaseMilestone` refuses them without a matching key before any node is called. Stages locked before this design existed have no `keyHolder` and still release with the key Salda stored for them.

### Trusted checker

The sender names someone at home (in the demo, Amaka in Lagos or Siti in Surabaya). The checker has a 40-character random token; changing or removing the checker makes a new token, so old links stop working. The sender's browser builds the link `/c/{token}?m={stage}#k={key}`. Everything after `#` stays in the browser and is not sent when the page loads. The checker's page checks the key against the stage's hash in the browser, shows the builder's photo proof, and sends the key only when the checker presses approve. `checkerApprove` checks the key again and pays through the same `releaseMilestone` path; the receipt records `approvedBy`. The checker view is built field by field and carries no key, no vendor token and no checker token.

### Early-claim attempt

[src/lib/claim-attempt.ts](../src/lib/claim-attempt.ts). The vendor's page posts to `/api/vendor/{token}/claim`. The server makes a fresh random 32-byte key and asks the recipient node to `settle_invoice` with it. It then reads the invoice back with `get_invoice`. The whole attempt runs inside `withAction`, so the Inspector shows the balances before and after (unchanged), the request, the node's exact error and the read-back. The response carries only the hash of the guess, never a preimage. If a node ever accepted the guess, the server logs a critical error and the page turns red.

### Payment requests

[src/lib/requests.ts](../src/lib/requests.ts). Asking creates an ordinary invoice on the recipient node. Salda keeps a copy of its preimage server-side only to write the receipt, and deletes it once the request is paid or closed. Mum's page keeps a withdraw token in her browser; no API response returns it to anyone else. At most 25 requests can be open at once, and requests paid in any 24 hours may not add up to more than one maximum send (€500 or RM2,400). That cap, not the 25-request limit, is what bounds the money a request link can move, because paying a request closes it.

## Where trust sits

Stated plainly, because "escrow" invites assumptions.

**Protected payments: Salda cannot release them on its own.**
- The release key for each stage is made in the sender's browser and stays there. Salda's server and the recipient node see only its SHA-256 hash while the money is set aside. The hold invoice is created from that hash, so the recipient node cannot claim the money and Salda has nothing stored that could.
- The key reaches Salda's server only when someone holding it approves: the sender pressing **Approve and pay**, or a checker using their link. The server checks the key against the hash, then passes it to the recipient node in `settle_invoice`. After that it is public on the receipt as proof of payment.
- **Refunds need no key.** Cancelling, or the sweeper at the deadline, calls `cancel_invoice`. Salda can always return the money to the sender, but it cannot redirect it to anyone else.
- The builder cannot take money that is already set aside. The vendor page's early-claim button demonstrates this against the node itself. (Without sign-in, see below, someone with the app's address can still set aside a *new* stage of a job made on their own device and pay it.)
- If the browser's storage is cleared or the sender switches device, the stage can only be cancelled, unless the sender pastes the key back in (it can be copied from the stage's "Release key" panel).

**Trusted checker.**
- Anyone holding the full checker link (token plus `#k=` key) can approve that stage. This is the point of the link, so it should be sent privately.
- The key sits after the `#`, which browsers never send to a server. **Send the link** hands the message to the device's own share menu (Web Share API), or copies it where there is none, so the key goes straight to WhatsApp or another app on the phone and never through a web address such as `wa.me`. The checker page removes `#k=` from its address bar as soon as it has read it, keeping the key only for that tab (sessionStorage).
- A refunded stage gets a new key when it is set aside again, so an old link cannot pay it. The server refuses a payment hash that any stage, hold, request or receipt in any corridor has ever used (`usedHashes`), so an old hash cannot be re-sent to bring a link back.

**Everything else still uses server-made secrets.**
- **Savings circle:** Salda's server makes each member's preimage and keeps it in `db.secrets` until the pot is released. Salda decides when to release. The round is all-or-nothing by coordination, not by cryptography: holds are settled one after another, and a crash between settlements leaves a partial payout that the sweeper completes on restart.
- **Instant payments, daily support and payment requests** are ordinary invoices. Salda's server makes the preimage and gives it to the recipient node with the invoice, so there is no held stage to protect.

**Salda runs the nodes.**
- In this build Salda's server drives both the sender node and the recipient node, so the sender's channel balance sits on a node Salda controls. The release key stops Salda from paying out a held stage; it does not stop a dishonest operator from spending the sender's unheld balance. A production version would run the sender's node or wallet on the sender's side.
- The early-claim attempt is made by the recipient node, which stands in for the builder's own node. What it shows is that node's own check (the key's SHA-256 must equal the payment hash). The stronger guarantee is upstream: the sender's side of the payment only lets go in exchange for the right key, so even a node changed to skip the check could not claim it.

**Salda serves the code that makes the key.**
- The release key is made by JavaScript that Salda's server sends to the browser. A dishonest operator could ship code that copies the key out. This is the usual limit of keys made in a web page. A production version would put the key logic in an installed or signed app, or the sender's own wallet, that Salda cannot change silently.

**Secrets in the API and the Inspector.**
- Unsettled preimages never leave the server through an API route. Server-held ones live in `db.secrets`, are excluded from every view, and the Inspector log masks both `new_invoice`'s and `settle_invoice`'s `payment_preimage`. A key that reached `settle_invoice` is shown on the receipt once the payment completes, so a node failing mid-release never leaves a valid key in the log. The only preimage logged as sent is the early-claim attempt's random guess, labelled "vendor's guessed key (random, cannot fit the lock)".
- If `settle_invoice` succeeds but the sender's node is slow to confirm, the stage is marked as confirming: it is never refunded, and the sweeper writes the receipt once the payment shows as complete.

**There is no sign-in.** The demo is deliberately open so judges can use a hosted link. What that means:
- Anyone who can reach `/app` acts as the sender for instant sends, daily support, the circle and paying requests, from the one demo balance.
- **Protected jobs are bound to the device that created them.** That browser keeps a random device secret (`src/components/device-key.ts`) and sends it with every sender request; the job stores only its hash. Only that device can set a stage aside, cancel it, change or remove the checker, or see the builder's and checker's link tokens: the sender API returns those tokens to no one else. Paying a set-aside stage needs its release key, from whichever device holds it. Jobs made before this existed are claimed by the first device that acts on them.
- So a builder with only their vendor link cannot set aside or pay the stages of the sender's job, cannot read the checker's link, and cannot cancel. They could still open the app's address and spend the demo balance some other way, as anyone could.
- Request links: anyone holding one can pay or decline it, within the daily cap above. `/ask` is open, capped at 25 open requests.
- A production version needs real sender sign-in (a passkey or a device key registered on first use) in front of every sending action.

## Hold duration

Fiber accepts a final expiry between 16 hours and 14 days. For windows of 16 hours or more Salda requests it explicitly (`final_expiry_delta`). For shorter (demo) windows the node default applies and Salda enforces the deadline itself by cancelling the invoice. Splitting a job into stages keeps each hold short, which also keeps channel liquidity from being tied up for weeks.

## Persistence

`./data/salda-<mode>.json` (Europe → Nigeria) and `./data/salda-<mode>-my-id.json` (Malaysia → Indonesia) hold receipts, jobs, streams, the circle, payment requests, the Inspector log and, in sim mode, the simulator's channel state. The active corridor is stored in `./data/salda-settings.json`. Proof photos are files in `./data/proofs`. Old data files load unchanged: new fields (`keyHolder`, `checker`, `review`, `requests`, `corridor`) are optional and default when missing. Writes are atomic (temp file + rename) and state changes run under a single in-process lock. This suits one server process; a multi-instance deployment needs a real database.

Release keys for protected stages are not in any of these files. They are in the sender's browser.

## Corridors

The same product runs in two corridors, defined in [src/lib/corridors.ts](../src/lib/corridors.ts):

| Corridor | Route | Currencies | Cast | Savings circle |
| --- | --- | --- | --- | --- |
| `eu-ng` (default) | Milan → Lagos | EUR → NGN | Mum; builder Chinedu; checker Amaka O. | Ajo / Esusu |
| `my-id` | Kuala Lumpur → Surabaya | MYR → IDR | Ibu; builder Pak Budi; checker Siti R. | Arisan |

Amounts are still stored in Salda's internal unit, the euro (`amountEur`, and the asset peg in `money.ts`). A corridor only changes how amounts are shown and typed (`money()` in `corridors.ts` formats €/RM for the sender and ₦/Rp for the recipient), plus the cast, cities and wording. `amountNgn` fields hold the amount in the recipient's currency of the item's corridor. Exchange rates are live from ExchangeRate-API (`src/lib/fx.ts`), refreshed every few hours; the fixed figures in `corridors.ts` (EUR → NGN 1,710; EUR → MYR 4.80, MYR → IDR 4,350) are used only if no live rate has ever been fetched, and every view says which it used. Cash-out to a naira or rupiah bank account is not paid out on testnet.

Each corridor is its own demo world with its own data file, so jobs, receipts, requests and circle members never mix. The app shows the active corridor, switched with the header control, the `set_corridor` action or the deep link `/app?corridor=my-id` (and `eu-ng` back). [src/lib/world.ts](../src/lib/world.ts) scopes each request to a world with `AsyncLocalStorage`: public links (vendor, checker, request, receipt) run in the world that holds their token, whichever corridor is active, and the background sweeper runs every world. In live mode both worlds share the same nodes and the same balance.
