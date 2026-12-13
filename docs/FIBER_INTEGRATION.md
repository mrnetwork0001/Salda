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
| `get_invoice` | Lagos | Poll until `Received` to confirm a hold is locked |
| `settle_invoice` | Lagos | Release a hold by revealing the preimage |
| `cancel_invoice` | Lagos | Refund a hold |

Two details that are easy to get wrong:

- **Hash algorithm.** Fiber defaults to `ckb_hash`. Salda uses SHA-256 so receipts can be verified in a browser, and must say so on every invoice.
- **Spendable balance.** Funds offered in a pending TLC still count in `local_balance`, so Salda subtracts `offered_tlc_balance`. This follows the reference; confirm it on your node version.

## Running live nodes

> Not yet verified end to end by the authors of this repo. The scripts are written against the RPC reference. Treat the first run as the test.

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
6. **Switch the app over:** set `SALDA_FIBER_MODE=live` in `.env.local` and restart. The badge turns to `LIVE FIBER`, and the Inspector links each channel's funding transaction on the CKB explorer.

Notes:
- Payments flow Milan → Lagos, so Lagos needs inbound capacity. A channel opened by Milan gives exactly that. For refunds nothing moves, so no reverse capacity is needed.
- With a hub, the hub needs outbound capacity toward Lagos at least as large as Milan's toward the hub.
- The RPC has no authentication by default. Never expose it publicly; put the nodes and the app on the same private network, or set the `*_RPC_TOKEN` variables if your nodes require a bearer token.

## Stablecoin channels

Set `SALDA_ASSET=UDT` and `SALDA_UDT_TYPE_SCRIPT` to the token's type script. Salda then passes `udt_type_script` on invoices and only counts channels funded with that token. `open-channels.mjs` opens CKB channels only; open a UDT channel by adding `funding_udt_type_script` to `open_channel`. Not tested.

## The simulator

[src/lib/sim-network.ts](../src/lib/sim-network.ts) implements the methods above for three nodes with a 0.1% hub routing fee, hold-invoice state (`Open` → `Received` → `Paid` / `Cancelled`), and preimage checking. It adds a 25–55 ms delay to `send_payment` and `settle_invoice` so timings are not implausibly small. Everything it produces is labelled `SIMULATED` in the UI and on receipts.
