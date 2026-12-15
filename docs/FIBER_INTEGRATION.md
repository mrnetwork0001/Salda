# Fiber Network integration

Field names below follow the fnn RPC reference
(`crates/fiber-lib/src/rpc/README.md` in `nervosnetwork/fiber`, `develop` branch).

## RPC methods Salda calls

| Method | Node | Used for |
|---|---|---|
| `node_info` | all | Inspector: identity and version |
| `list_channels` | Milan, Lagos, hub | Balance (`local_balance − offered_tlc_balance`), before/after deltas, funding outpoint for the explorer link |
| `new_invoice` | Lagos | With `payment_preimage`: ordinary invoice. With only `payment_hash`: hold invoice. Always `hash_algorithm: "sha256"`. |
| `send_payment` | Milan | Pays the invoice; routing through a hub is automatic |
| `get_payment` | Milan | Poll until `Success` or `Failed`; read `fee` |
| `get_invoice` | Lagos | Poll until `Received` to confirm a hold is locked; read the hold back after an early-claim attempt |
| `settle_invoice` | Lagos | Release a hold by revealing the preimage. Also the early-claim attempt, with a wrong one on purpose |
| `cancel_invoice` | Lagos | Refund a hold; close a declined, withdrawn or expired payment request |

Two details that are easy to get wrong:

- **Hash algorithm.** Fiber defaults to `ckb_hash`. Salda uses SHA-256 so receipts can be verified in a browser, and must say so on every invoice.
- **Spendable balance.** Funds offered in a pending TLC still count in `local_balance`, so Salda subtracts `offered_tlc_balance`. This follows the reference; confirm it on your node version.

The node keys are fixed (`milan` sends, `lagos` receives, `hub` routes). In the Malaysia → Indonesia corridor the UI calls them Kuala Lumpur and Surabaya, but the same two nodes answer.

## Which feature makes which calls

Every call goes through `gateway.rpc`, so each one appears in the Inspector under the action that made it, with the channel balances before and after.

| Feature | Calls, in order | Notes |
|---|---|---|
| Send, bills, daily support | Lagos `new_invoice` (`payment_preimage`, `expiry` 600 s) → Milan `send_payment` → Milan `get_payment` | Salda makes the preimage. It is redacted from the Inspector's `new_invoice` entry until the payment settles. |
| Set aside a protected stage | Lagos `new_invoice` (**`payment_hash` only**) → Milan `send_payment` → Lagos `get_invoice` until `Received` | The hash comes from the sender's browser, which keeps the preimage. Salda checks it is `0x` + 64 hex and not already in use, and stores no secret. |
| Approve and pay (sender or checker) | Lagos `settle_invoice` (`payment_hash`, `payment_preimage` = the key from the browser) → Milan `get_payment` until `Success` | The server checks `sha256(key) == payment_hash` first, so a wrong key never reaches a node. The Inspector masks the key in this call; it appears on the receipt once the payment completes. If `get_payment` times out after a successful `settle_invoice`, the stage is marked as confirming and is never refunded; the sweeper writes the receipt when it shows `Success`. |
| Cancel, or deadline refund | Lagos `cancel_invoice` | No key needed. |
| Builder tries to take it early | Lagos `settle_invoice` with a **random 32-byte preimage** → Lagos `get_invoice` | Expected: error code `-32000`, message `Hash mismatch`, and the invoice still `Received`. This random guess is the only preimage the Inspector logs as sent. |
| Mum asks | Lagos `new_invoice` (`payment_preimage`, `expiry` = the request's lifetime: 24 h by default, 30 s to 3 days) | The encoded invoice is what the `/q/{id}` page pays. |
| You pay Mum's request | Milan `send_payment` (`invoice`) → Milan `get_payment` until `Success` | The receipt uses `payment_preimage` from `get_payment` when the node returns it, otherwise the copy Salda kept. |
| Decline, withdraw or expire a request | Lagos `cancel_invoice` | An error is ignored on purpose: a node may refuse to cancel an invoice it has already expired, and either way it can no longer be paid. |
| Savings circle | One hold per member, as for a protected stage, but with a server-made preimage; then `settle_invoice` for each, or `cancel_invoice` for each | |

### Hold invoices from a client-supplied hash

`new_invoice` with `payment_hash` (and no `payment_preimage`) is the same call Salda always made for holds. What changed is where the hash comes from: the sender's browser runs `crypto.getRandomValues(32 bytes)` and SHA-256 over the raw bytes, and sends only the hash. With `hash_algorithm: "sha256"`, fnn checks a later `settle_invoice` preimage against that hash, so the node needs nothing from Salda to enforce it. If fnn rejects a duplicate `payment_hash`, that matches Salda's own check that a hash is not reused.

### The early-claim attempt

The point of the button is to show the node, not Salda's server, refusing. So the server deliberately sends `settle_invoice` with a key it knows is wrong. The error text was taken from the fnn source (`SettleInvoiceError::HashMismatch` in `invoice/store.rs`, returned by the RPC layer as code `-32000`). A running fnn v0.10.1 node returned exactly `Hash mismatch`, and the invoice stayed `Received`. The vendor page shows whatever the node actually returns: it uses the key-mismatch wording only when the message contains "hash mismatch", and a neutral "the network would not release this money" otherwise. A random 32-byte guess matching a SHA-256 hash is not a realistic outcome. If a node ever accepted it, Salda would log a critical error and the page would say so.

## Running live nodes

> **Verified on 15 Dec 2026** with fnn v0.10.1 on CKB testnet: two nodes (milan, lagos), one direct 2,000 CKB channel (funding transaction [`0x24d6cc68…`](https://testnet.explorer.nervos.org/transaction/0x24d6cc68eb303970b650de56e916165829def19cc15fc2ef8351edc01e8038d5)).
> `smoke-test.mjs` passed (instant payment ~61 ms, hold released ~55 ms, hold refunded). Through the app: send 25 ms, stage released 22 ms, early claim refused with `Hash mismatch`, cancel refunded, circle round paid out, request paid, daily stream ~24 ms per day. Network fee is 0 on a direct channel.
> Not yet run live: a hub between the nodes, and UDT (RUSD) channels.

1. **Get `fnn`** from <https://github.com/nervosnetwork/fiber/releases>, along with its `config/testnet/config.yml`.
2. **Create one directory per node** (`milan`, `lagos`, and optionally `hub`). In each: a copy of `config.yml` with unique ports, and `ckb/key` containing that node's private key. Suggested ports:

   | Node | P2P | RPC |
   |---|---|---|
   | milan | 8228 | 8227 |
   | hub | 8238 | 8237 |
   | lagos | 8248 | 8247 |

3. **Fund each node's address** with testnet CKB from <https://faucet.nervos.org>. The node that opens a channel needs the funding amount plus cell capacity and fees.
4. **Start each node:**
   ```bash
   FIBER_SECRET_KEY_PASSWORD='choose-one' RUST_LOG=info ./fnn -c config.yml -d .
   ```
5. **Open the channels and test them:**
   ```bash
   cp .env.example .env.local        # set the RPC URLs, uncomment FIBER_HUB_RPC_URL for three nodes
   node scripts/fiber/open-channels.mjs 1000   # CKB per channel; waits for on-chain confirmation
   node scripts/fiber/smoke-test.mjs           # instant payment, hold+release, hold+refund
   ```
   The nodes listen on `0.0.0.0`, so they announce no address. `open-channels.mjs` then connects to `/ip4/<rpc host>/tcp/<rpc port + 1>/p2p/<peer id>`, deriving the peer id from the node's pubkey; set `FIBER_LAGOS_P2P_ADDR` (or `FIBER_HUB_P2P_ADDR`) to override it.
   The accepting node puts in its own `auto_accept_channel_ckb_funding_amount` (100 CKB by default), so **fund it too**, not just the opener.
6. **Switch the app over:** set `SALDA_FIBER_MODE=live` in `.env.local` and restart. Set `SALDA_UNITS_PER_EUR=1` so a 2,000 CKB channel shows as about €1,900 to spend (the default is 100 CKB = €1). The badge turns to `LIVE FIBER`, and the Inspector links each channel's funding transaction on the CKB explorer.

Notes:
- Payments flow Milan → Lagos, so Lagos needs inbound capacity. A channel opened by Milan gives exactly that. For refunds nothing moves, so no reverse capacity is needed.
- With a hub, the hub needs outbound capacity toward Lagos at least as large as Milan's toward the hub.
- Both corridors use the same two nodes and the same balance in live mode. Money set aside in one corridor is not spendable in the other.
- The RPC has no authentication by default. Never expose it publicly; put the nodes and the app on the same private network, or set the `*_RPC_TOKEN` variables if your nodes require a bearer token.

## Stablecoin channels

Set `SALDA_ASSET=UDT` and `SALDA_UDT_TYPE_SCRIPT` to the token's type script. Salda then passes `udt_type_script` on invoices and only counts channels funded with that token. `open-channels.mjs` opens CKB channels only; open a UDT channel by adding `funding_udt_type_script` to `open_channel`. Not tested.

## The simulator

[src/lib/sim-network.ts](../src/lib/sim-network.ts) implements the methods above for three nodes with a 0.1% hub routing fee, hold-invoice state (`Open` → `Received` → `Paid` / `Cancelled`), and preimage checking. `settle_invoice` checks in the same order and returns the same messages as fnn: `Invoice not found`, then `Hash mismatch`, then the invoice status (`Invoice is still open`, `Invoice is already cancelled`, `… expired`, `… paid`), all with code `-32000`. It adds a 25–55 ms delay to `send_payment` and `settle_invoice` so timings are not implausibly small. Everything it produces is labelled `SIMULATED` in the UI and on receipts.
