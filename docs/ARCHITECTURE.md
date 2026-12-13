# Salda — Architecture

## Overview

```mermaid
flowchart LR
    S["Sender's browser\n/app"] --> API["Next.js API\n/api/salda"]
    V["Vendor's phone\n/v/<token>"] --> VAPI["/api/vendor"]
    R["Anyone\n/r/<id>"] --> RAPI["/api/receipt"]
    API --> GW["gateway.ts\n(logs every call)"]
    VAPI --> DB[("JSON store\n./data")]
    RAPI --> DB
    GW --> DB
    GW -->|live| A["fnn: Milan"]
    GW -->|live| B["fnn: Lagos"]
    GW -->|sim| SIM["sim-network.ts\nMilan → hub → Lagos"]
    A <-->|"payment channel(s),\noptionally via a hub"| B
    A -.->|open / close| CKB["Nervos CKB"]
    B -.-> CKB
```

One code path serves both modes. `gateway.rpc(node, method, params)` sends a JSON-RPC request either over HTTP to a real node or to the in-process simulator, and records the request, response and duration for the Inspector.

## Building blocks ([src/lib/payments.ts](../src/lib/payments.ts))

**Instant payment.** The server generates a preimage, asks the Lagos node for an invoice with that preimage (`hash_algorithm: "sha256"`), has the Milan node pay it, and polls `get_payment` until `Success`. The preimage is published on the receipt.

**Hold payment.** The server generates a preimage but gives the Lagos node only its hash. The Lagos node accepts the incoming payment and holds it (`Received`); it cannot claim it. Later the server either calls `settle_invoice` with the preimage (pay) or `cancel_invoice` (refund).

## Products

| Product | Built from | Notes |
|---|---|---|
| Send, bills | 1 instant payment | |
| Daily support | N instant payments on a timer | Accelerated in the demo: one "day" every 2 s |
| Protected job | 1 hold payment per stage | Stages are sequential, so only one is locked at a time. Each has a window; the sweeper cancels it at the deadline. |
| Savings circle | 1 hold payment per contributor | Released together when all are locked, cancelled together at the deadline |

Background work ([engine.ts](../src/lib/engine.ts)) runs on a one-second timer and is also nudged by every API request, so it keeps working on hosts without long-lived processes as long as a page is open.

## Where trust sits

Stated plainly, because "escrow" invites assumptions:

- **Salda's server holds the release secret.** A protected payment is custodial in the sense that Salda decides when to reveal the preimage. The vendor cannot take the money early and the sender cannot spend it elsewhere while it is held, but both trust Salda to follow the sender's approve/cancel instruction.
- **The circle is all-or-nothing by coordination, not by cryptography.** Each member's hold is settled one after another. A crash between settlements leaves a partial payout that the sweeper completes on restart.
- **Unsettled preimages never leave the server.** They live in `db.secrets`, are excluded from every API view, and are redacted from the Inspector log until the payment settles.
- **There is no authentication.** The vendor link is an unguessable token; the sender dashboard is open.

A production design would move the release secret to the sender's device, so Salda could not release funds on its own.

## Hold duration

Fiber accepts a final expiry between 16 hours and 14 days. For windows of 16 hours or more Salda requests it explicitly; for shorter (demo) windows the node default applies and Salda enforces the deadline itself by cancelling the invoice. Splitting a job into stages keeps each hold short, which is also what keeps channel liquidity from being tied up for weeks.

## Persistence

`./data/salda-<mode>.json` holds receipts, jobs, streams, the circle, the Inspector log and (in sim mode) the simulator's channel state. Proof photos are files in `./data/proofs`. Writes are atomic (temp file + rename) and state changes run under a single in-process lock. This suits one server process; a multi-instance deployment needs a real database.
