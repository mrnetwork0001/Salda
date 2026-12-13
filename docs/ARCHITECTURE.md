# Salda — System Architecture

## High-Level Overview

Salda abstracts Nervos CKB & Fiber Network payment channels behind a consumer-grade EUR / NGN fintech experience. Users in Europe fund a single Fiber channel once and interact with three integrated financial rails without ever seeing gas fees, UTXOs, or channel state mechanics.

```mermaid
flowchart LR
    EU["Europe User (Italy / EU)\nWeb App (EUR View)"] --> API["Salda Next.js API\n& Orchestrator"]
    API --> NodeA["Fiber Node A (Milan)\nfnn JSON-RPC :8227"]
    NodeA <-->|"Off-Chain Payment Channel\nCKB / UDT Stablecoin\nHTLC / TLC Routing"| NodeB["Fiber Node B (Lagos)\nfnn JSON-RPC :8228"]
    NodeB --> NG["Nigeria Recipient / Biller\n(NGN View)"]
    NodeA -.->|"Channel Open / Close Settlement"| CKB["Nervos CKB L1\n(Testnet / Mainnet)"]
    NodeB -.->|"Channel Open / Close Settlement"| CKB
```

---

## Pillar 1: Direct-to-Biller & Automated Micro-Drip
- **Use Case:** Instant €2–€15 utility/data payments (IKEDC/NEPA, MTN/Airtel) or daily €5 family allowance streams.
- **Fiber Flow:**
  1. Recipient/Biller node calls `new_invoice(amount, currency, description)`.
  2. Sender node calls `send_payment(invoice)` over the open Fiber channel.
  3. Payment settles off-chain in `<100ms` with near-zero fee.

## Pillar 2: Trustless Milestone Escrow (HTLC Hold Invoices)
- **Use Case:** Paying a Nigerian contractor, landlord, or supplier only upon verified delivery.
- **Fiber Flow:**
  ```mermaid
  sequenceDiagram
      participant S as Europe Sender (Node A)
      participant O as Salda Orchestrator
      participant R as Nigeria Vendor (Node B)
      O->>O: Generate 32-byte preimage & payment_hash = SHA256(preimage)
      O->>R: new_invoice(amount, payment_hash) [Hold Invoice]
      S->>R: send_payment(invoice) [Funds locked in HTLC]
      R-->>S: Uploads proof of delivery (photo / receipt)
      alt Sender Approves
          S->>O: Tap "Release Milestone"
          O->>R: settle_invoice(payment_hash, payment_preimage)
          R-->>S: Atomic settlement complete (<100ms)
      else Dispute / Expiry
          O->>R: cancel_invoice(payment_hash)
          R-->>S: HTLC cancelled, instant 100% refund
      end
  ```

## Pillar 3: Cross-Border Ajo / Esusu Rotating Savings Circles
- **Use Case:** 5–10 diaspora & home-country friends contribute €25–€50/week; one member receives the full pot each cycle.
- **Fiber Flow:**
  1. Circle coordinator creates a weekly round with a target recipient.
  2. Each member locks their contribution via a Fiber Hold Invoice (or direct channel transfer into the round coordinator node).
  3. Once all members have locked in, the round settles atomically to the week's recipient in `<1 second` with zero cross-border wire fees.
