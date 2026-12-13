# CLAUDE.md — Salda (Fiber Network Product Hackathon)

> **Salda** (from Italian *saldare* — "to settle") is a borderless diaspora treasury, conditional escrow, and rotating savings (**Ajo / Esusu / Arisan**) platform built on **Nervos CKB & Fiber Network** for the **Europe ↔ Nigeria** corridor (and globally expandable to SEA).

## Hackathon Context & Hard Deadline
- **Event:** Show Me the Use Case: Fiber Network Product Hackathon (Nervos Community Catalyst)
- **Deadline:** Friday, **18 December 2026, 23:59 UTC** (no extensions)
- **Prize Pool:** $20,000 (1st Place: $6,500)
- **Platform:** CKBoost
- **Judging Priorities:** User-facing product (NO infra-only), UX & user friendliness, real Fiber Network integration, market viability (BRI Venture & MDI Venture advisors), functional demo + hosted UI + video.

## Repository Map
- `docs/ARCHITECTURE.md` — System design & payment flows for all 3 pillars.
- `docs/FIBER_INTEGRATION.md` — Fiber Network Node (FNN) JSON-RPC methods, Hold Invoices, and local multi-node setup.
- `docs/SUBMISSION_GTM.md` — Full CKBoost submission text, market research, unit economics, GTM, and roadmap.
- `docs/DEMO_SCRIPT.md` — 2.5-minute 1st-place video demo script.
- `src/lib/fiber-rpc.ts` — Typed JSON-RPC 2.0 client for Fiber Network Node (`node_info`, `list_channels`, `open_channel`, `new_invoice`, `send_payment`, `settle_invoice`, `cancel_invoice`, `get_invoice`).
- `src/lib/salda-store.ts` — In-memory / JSON-backed state store for Salda flows (Direct Bills & Micro-Drips, HTLC Escrows, Ajo/Esusu Circles) with seamless **Live Fiber Node** vs **Local Simulation** fallback.
- `src/app/api/fiber/route.ts` — Next.js API routes bridging the UI to the Fiber RPC nodes (Milan Sender Node + Lagos Recipient Node).
- `src/app/page.tsx` — Consumer-facing Salda Dashboard UI (EUR / NGN display, Fiber channel status pill, and interactive tabs for all 3 pillars).

## Environment Variables (`.env.local`)
```env
# Set to "live" when running local/VPS Fiber Network Nodes, or "sim" for hosted UI demo without public LSP
SALDA_FIBER_MODE=sim

# Fiber Node A (Europe / Italy Sender Node)
FIBER_SENDER_RPC_URL=http://127.0.0.1:8227

# Fiber Node B (Nigeria / Recipient & Biller Node)
FIBER_RECEIVER_RPC_URL=http://127.0.0.1:8228

# Optional: CKB Testnet RPC
CKB_RPC_URL=https://testnet.ckb.dev/rpc
```

## Development Commands
```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # Verify TypeScript + Next.js production build
```

## Engineering Priorities for Claude Code (To Reach 1st Place)
1. **Wire Real Local Fiber Nodes (`SALDA_FIBER_MODE=live`):**
   - Use `fiber-forge` or local `fnn` binaries (see `docs/FIBER_INTEGRATION.md`) to spin up Node A (Milan) and Node B (Lagos) on CKB Testnet/Devnet with an open channel.
   - Verify `new_invoice` -> `send_payment` (Pillar 1), `new_invoice(payment_hash)` -> `send_payment` -> `settle_invoice(preimage)` / `cancel_invoice` (Pillar 2), and multi-invoice round settlement (Pillar 3).
2. **Persist State Properly:**
   - Upgrade `src/lib/salda-store.ts` from in-memory to SQLite (e.g., `better-sqlite3` or Prisma) or JSON file persistence so escrows, receipts, and Ajo rounds survive reloads.
3. **Polish UX & Receipt Verification:**
   - Add downloadable/shareable payment receipts showing real Fiber `payment_hash`, `preimage`, settlement latency (`ms`), and EUR/NGN equivalent.
   - Add a live "Fiber Inspector Drawer" (toggleable for judges) showing the raw JSON-RPC calls & channel balance delta while keeping the default consumer UI dead-simple.
4. **Deploy Hosted UI + Record Demo Video:**
   - Deploy Next.js app to Vercel (with `SALDA_FIBER_MODE=sim` or connected to a VPS running `fnn`).
   - Record the 2.5-minute video following `docs/DEMO_SCRIPT.md` showing live local Fiber node transactions.

## Coding Conventions
- Keep consumer UI clean, fintech-grade (no cluttered crypto jargon on the main screen; put technical Fiber hashes/RPC details in expandable badges or the Judge Inspector).
- Clearly distinguish `LIVE FIBER` vs `SIMULATED` mode in the UI header badge to satisfy hackathon transparency rules.
- Always run `npm run build` before committing or deploying.
