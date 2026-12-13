# Salda

**Send money home. Release it when the job is done.**

Salda (from the Italian *saldare*, "to settle") is a consumer payments app for the Europe → Nigeria corridor, built on **Nervos CKB and Fiber Network** for the *Show Me the Use Case* Fiber Network Product Hackathon.

| | What the user does | What Fiber does |
|---|---|---|
| **Send and pay bills** | Sends €4 for electricity or €5 to family | `new_invoice` → `send_payment` |
| **Daily support** | Streams €5 a day for a month | 30 separate channel payments |
| **Protected payments** | Sets money aside per job stage; pays on approval, auto-refund on timeout | Hold invoices, `settle_invoice`, `cancel_invoice` |
| **Savings circle (Ajo / Esusu)** | All-or-nothing round: pot pays only when everyone is in | One hold invoice per member |
| **Receipts** | Anyone verifies a payment in their browser | `SHA-256(preimage) = payment_hash` |

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

- `http://localhost:3000` — landing page
- `http://localhost:3000/app` — the app (`?tab=protected`, `?inspector=1` deep links)
- `/v/<token>` — a vendor's no-login page (link is generated per job)
- `/r/<id>` — a public, verifiable receipt

To try the vendor page on a phone, open the app through your computer's network address (for example `http://192.168.1.20:3000/app`) so the shared link is reachable.

## Live and simulated modes

The header badge on every screen, and every receipt, says which one you are in.

- **`SALDA_FIBER_MODE=sim`** (default). Requests go to an in-process simulator of three Fiber nodes (Milan → hub → Lagos) that answers the same JSON-RPC methods with the same field names as `fnn`. No node, channel or coin is involved.
- **`SALDA_FIBER_MODE=live`**. The same requests go over HTTP to real `fnn` nodes. See [docs/FIBER_INTEGRATION.md](docs/FIBER_INTEGRATION.md).

Both modes run one code path ([src/lib/gateway.ts](src/lib/gateway.ts)); only the transport differs.

## What is real and what is not

**Works in this build:** instant payments, the daily stream, multi-stage protected payments with automatic refund, the vendor link with photo proof, all-or-nothing circle rounds, verifiable receipts, the Fiber Inspector, and JSON-file persistence.

**Simulated or not built:**
- Cash-out to naira and delivery to real billers. The corridor ends at the Lagos Fiber node.
- The EUR/NGN rate is a fixed indicative figure, and with CKB channels the EUR/CKB rate is a fixed demo peg.
- No accounts, sign-in or identity checks. Anyone who can open the app can act as the sender.
- Protected payments are **not trustless**: Salda's server holds the preimage that releases each hold.
- The circle demo pays every member's contribution from the one sender node.
- **Live mode has not yet been run against real nodes.** It is written against the fnn RPC reference and exercised through the simulator. Run `node scripts/fiber/smoke-test.mjs` on real nodes before relying on it.

## Layout

```
src/app/page.tsx              Landing page
src/app/app/page.tsx          The app (Send, Protected, Circle, Activity)
src/app/v/[token]/page.tsx    Vendor page
src/app/r/[id]/page.tsx       Public receipt with in-browser verification
src/app/api/                  salda (sender), vendor, receipt, proof
src/components/               Panels, Inspector, shared UI
src/lib/gateway.ts            Every RPC call goes through here and is logged
src/lib/sim-network.ts        The simulator
src/lib/payments.ts           Instant payment and hold-invoice primitives
src/lib/escrow.ts drip.ts circle.ts   The three products
src/lib/engine.ts             Auto-refunds, payouts and stream ticks
src/lib/db.ts                 JSON persistence (./data, one file per mode)
scripts/fiber/                Open channels and smoke-test live nodes
```

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — how the pieces fit and where trust sits
- [docs/FIBER_INTEGRATION.md](docs/FIBER_INTEGRATION.md) — RPC methods used, running live nodes
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) — the 2.5-minute video
- [docs/SUBMISSION_GTM.md](docs/SUBMISSION_GTM.md) — submission text, market and roadmap
