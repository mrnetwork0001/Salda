# Fiber Network Integration Guide

## 1. JSON-RPC Methods Used by Salda

Salda communicates with Fiber Network Nodes (`fnn`) via standard JSON-RPC 2.0 over HTTP (`src/lib/fiber-rpc.ts`):

| Method | Purpose in Salda |
| :--- | :--- |
| `node_info` | Health check, pubkey, and live network status in the UI header. |
| `connect_peer` | Connects Node A (Milan) to Node B (Lagos). |
| `open_channel` | Opens a CKB or UDT stablecoin payment channel between peers. |
| `list_channels` | Displays real-time local & remote channel liquidity in EUR/CKB. |
| `new_invoice` | Creates standard invoices (Pillar 1) and Hold Invoices with custom `payment_hash` (Pillar 2 & 3). |
| `send_payment` | Routes instant off-chain payments across the channel. |
| `settle_invoice` | Releases a held HTLC invoice by revealing `payment_preimage` when a milestone is approved. |
| `cancel_invoice` | Cancels a held HTLC invoice and instantly refunds the sender. |
| `get_invoice` | Polls invoice status (`Open`, `Received` / held, `Paid`, `Cancelled`, `Expired`). |

---

## 2. Running Local Fiber Nodes for the Live Demo

### Option A: Using Fiber Forge (Fastest — 1 Command)
Fiber Forge (winner of the *Gone in 60ms* Fiber Infrastructure Hackathon) spins up a local CKB devnet + peered Fiber nodes with pre-funded channels:
```bash
# Install / run fiber-forge per https://github.com/nervosnetwork/fiber
# Map Node A RPC to :8227 and Node B RPC to :8228
```

### Option B: Running `fnn` Binaries on CKB Testnet (Pudge)
1. Download the latest `fnn` release from `https://github.com/nervosnetwork/fiber/releases`.
2. Claim CKB Testnet tokens from the **Nervos Pudge Faucet**: `https://faucet.nervos.org/`.
3. Run two nodes with separate `--dir` and RPC ports (`8227` for Milan Sender, `8228` for Lagos Receiver):
   ```bash
   fnn -c ./docker/node-milan.yml -d ./data/milan
   fnn -c ./docker/node-lagos.yml -d ./data/lagos
   ```
4. Connect peers and open a channel:
   ```bash
   curl -s http://127.0.0.1:8227 -H 'content-type: application/json' -d '{
     "id": 1, "jsonrpc": "2.0", "method": "open_channel",
     "params": [{"pubkey": "<LAGOS_NODE_PUBKEY>", "funding_amount": "0x174876e800", "public": true}]
   }'
   ```
5. Set `SALDA_FIBER_MODE=live` in `.env.local` and restart `npm run dev`.

---

## 3. Transparency: Live vs. Simulated Mode
Per hackathon rules (*"Submissions should explain what is fully working and identify any parts that are mocked or simulated"*):
- **Live Mode (`SALDA_FIBER_MODE=live`):** Every invoice, payment, HTLC hold, and settlement executes against real `fnn` JSON-RPC endpoints.
- **Simulated Mode (`SALDA_FIBER_MODE=sim`):** Used on the public hosted URL when no public LSP is attached; deterministically simulates channel balances, SHA-256 preimage locks, and sub-100ms settlement so judges can click through every flow immediately.
- **Fiat Off-Ramp / Billers:** EUR/NGN exchange rates and Nigerian biller webhooks (IKEDC, MTN) are simulated for the hackathon MVP, with a clear post-hackathon integration path via licensed local PSPs (Paystack/Flutterwave/Yellow Card).
