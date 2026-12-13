# CLAUDE.md — Salda (Fiber Network Product Hackathon)

> **Salda** (from Italian *saldare* — "to settle") is a borderless diaspora treasury, conditional escrow, and rotating savings (**Ajo / Esusu / Arisan**) platform built on **Nervos CKB & Fiber Network** for the **Europe ↔ Nigeria** corridor (and globally expandable to SEA).

## Hackathon Context & Hard Deadline
- **Event:** Show Me the Use Case: Fiber Network Product Hackathon (Nervos Community Catalyst)
- **Deadline:** Friday, **18 December 2026, 23:59 UTC** (no extensions)
- **Prize Pool:** $20,000 (1st Place: $6,500)
- **Platform:** CKBoost
- **Judging Priorities:** User-facing product (NO infra-only), UX & user friendliness, real Fiber Network integration, market viability (BRI Venture & MDI Venture advisors), functional demo + hosted UI + video.

## Repository Map
- `docs/ARCHITECTURE.md` — System design, payment building blocks, and where trust sits.
- `docs/FIBER_INTEGRATION.md` — fnn JSON-RPC methods used, live multi-node setup, the simulator.
- `docs/SUBMISSION_GTM.md` — CKBoost submission text, market, unit economics, GTM, roadmap.
- `docs/DEMO_SCRIPT.md` — 2.5-minute video demo script.
- `src/app/page.tsx` — Marketing landing page with "Launch app".
- `src/app/app/page.tsx` — The consumer app (Send, Protected, Circle, Activity tabs + Inspector).
- `src/app/v/[token]/page.tsx` — Vendor's no-login page (see locked funds, upload photo proof).
- `src/app/r/[id]/page.tsx` — Public receipt with in-browser SHA-256 verification.
- `src/app/api/salda/route.ts` — Sender API (state + all actions). Also `api/vendor`, `api/receipt`, `api/proof`.
- `src/lib/gateway.ts` — The only place RPC calls are made; routes to live nodes or the simulator and logs each exchange.
- `src/lib/fiber-rpc.ts` — JSON-RPC transport and fnn result types.
- `src/lib/sim-network.ts` — In-process simulation of three Fiber nodes behind the same RPC surface.
- `src/lib/payments.ts` — Instant payment and hold-invoice primitives; receipts.
- `src/lib/escrow.ts`, `drip.ts`, `circle.ts` — Protected jobs, daily stream, savings circle.
- `src/lib/engine.ts` — Background sweeper (auto-refunds, circle payout, stream ticks).
- `src/lib/db.ts` — JSON-file persistence in `./data` (one file per mode).
- `src/lib/views.ts` — Sanitized views; unsettled preimages never leave the server.
- `scripts/fiber/` — `open-channels.mjs` and `smoke-test.mjs` for live nodes.

## Environment Variables (`.env.local`)
See `.env.example` for the full list. The essentials:
```env
SALDA_FIBER_MODE=sim                      # "live" for real fnn nodes
FIBER_SENDER_RPC_URL=http://127.0.0.1:8227
FIBER_RECEIVER_RPC_URL=http://127.0.0.1:8247
# FIBER_HUB_RPC_URL=http://127.0.0.1:8237 # optional routing node
SALDA_ASSET=CKB                           # or UDT with SALDA_UDT_TYPE_SCRIPT
```

## Development Commands
```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # Verify TypeScript + Next.js production build
```

## Status and Remaining Priorities
Built: all three pillars on one live/sim code path, vendor page, verifiable receipts, Inspector, landing page, JSON persistence.

Remaining, in order:
1. **Run live nodes.** Live mode is written against the fnn RPC reference but has not been run on real nodes. Follow `docs/FIBER_INTEGRATION.md`, then `node scripts/fiber/smoke-test.mjs`. Fix whatever differs from the reference.
2. **Deploy.** Host the app next to the nodes (a VPS, not serverless, so the JSON store and the sweeper timer persist).
3. **Record the video** following `docs/DEMO_SCRIPT.md`.
4. **Update the submission text** with live-node status and verified market figures.

## Coding Conventions
- Keep consumer UI clean, fintech-grade (no cluttered crypto jargon on the main screen; put technical Fiber hashes/RPC details in expandable badges or the Judge Inspector).
- Clearly distinguish `LIVE FIBER` vs `SIMULATED` mode in the UI header badge to satisfy hackathon transparency rules.
- Always run `npm run build` before committing or deploying.
- Every Fiber call goes through `gateway.rpc`; never call a node directly, or the Inspector stops being truthful.
- Main screens use plain words ("set aside", "approve and pay", "proof of payment"). Fiber terms belong in the Inspector and on the receipt's technical lines.
- Never return an unsettled preimage from an API route.
