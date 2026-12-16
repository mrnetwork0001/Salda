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
- `docs/FIBER_LSP.md` — "Your own wallet": Fiber LSP (fnn v0.11) and fiber-lsp-sdk, sender-held channel keys; the two rc1 relay corrections.
- `docs/SUBMISSION_GTM.md` — CKBoost submission text, market, unit economics, GTM, roadmap.
- `docs/DEMO_SCRIPT.md` — 2.5-minute video demo script.
- `src/app/page.tsx` — Marketing landing page with "Launch app".
- `JUDGES.md` — Two-minute path through the app for judges; live vs simulated; where trust sits.
- `src/app/app/page.tsx` — The consumer app: sidebar shell, Home, Send, Protected, Circle, Activity, Inspector, guided tour (`?tour=1`), corridor switch (`?corridor=my-id`).
- `src/components/story.ts` — The family story: three goals and the cross-feature "what needs you" list.
- `src/components/release-keys.ts`, `device-key.ts` — Release keys made and kept in the sender's browser; the device secret that owns a job.
- `src/components/own-wallet.ts`, `use-own-wallet.tsx`, `own-wallet-panel.tsx` — The sender's own CKB key and Fiber channel in the browser (fiber-lsp-sdk, served from `/vendor` by `scripts/vendor-lsp-sdk.mjs`).
- `src/components/connect-wallet.ts`, `wallet-modal.tsx`, `privy-bridge.tsx` — Connect a wallet the user already has (JoyID, MetaMask/EIP-6963, UTXO Global, OKX, UniSat, or email/Google via Privy) to fund the own-wallet channel; themed picker and funding dialog.
- `src/components/tour.tsx` — Guided judge tour.
- `src/app/v/[token]/page.tsx` — Vendor's no-login page (see locked funds, upload photo proof, try to take it early).
- `src/app/c/[token]/page.tsx` — Trusted checker's no-login page; the release key travels in the URL fragment.
- `src/app/ask/page.tsx`, `src/app/q/[id]/page.tsx` — Mum's payment request, and the request as the sender pays it.
- `src/app/r/[id]/page.tsx` — Public receipt with in-browser SHA-256 verification.
- `src/app/api/salda/route.ts` — Sender API (state + all actions). Also `api/vendor` (+ `/claim`), `api/checker`, `api/request`, `api/receipt`, `api/proof`.
- `src/lib/gateway.ts` — The only place RPC calls are made; routes to live nodes or the simulator and logs each exchange.
- `src/lib/fiber-rpc.ts` — JSON-RPC transport and fnn result types.
- `src/lib/sim-network.ts` — In-process simulation of three Fiber nodes behind the same RPC surface.
- `src/lib/payments.ts` — Instant payment and hold-invoice primitives; receipts.
- `src/lib/escrow.ts`, `drip.ts`, `circle.ts`, `circle-rotation.ts` — Protected jobs (sender-held keys, checker), daily stream, savings circle.
- `src/lib/claim-attempt.ts` — The vendor's early-claim attempt: a real `settle_invoice` with a wrong key, refused.
- `src/lib/requests.ts` — Payment requests (Fiber invoice on the receiving node, paid by the sender).
- `src/lib/corridors.ts`, `world.ts` — Europe → Nigeria and Malaysia → Indonesia corridors, one demo world (data file) each.
- `src/lib/device.ts` — Device ownership of protected jobs (stores only a hash of the device secret).
- `src/lib/lsp.ts`, `own-sends.ts`, `src/app/api/lsp/` — LSP configuration, tenant registration, gas station, the tenant relay endpoint; server half of own-wallet sends and holds.
- `src/lib/engine.ts` — Background sweeper (auto-refunds, circle payout, stream ticks).
- `src/lib/db.ts` — JSON-file persistence in `./data` (one file per mode and corridor).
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
1. ~~Run live nodes.~~ Done 15 Dec 2026: two fnn v0.10.1 testnet nodes run from `~/salda-fiber` (outside the repo; `fiber.sh start|stop|status|balance`), smoke test and all app flows pass. Since then: a routing hub and the builder's node (fnn v0.10.1), and a Fiber LSP node (fnn v0.11.0-rc1, port 8267) for "Your own wallet", run 16 Dec 2026. Not yet live: RUSD channels.
2. ~~Deploy.~~ Done 16 Dec 2026: https://salda.mrnetwork.tech on a VPS, the app and all five nodes as systemd services (nodes moved from the Mac with their channels).
3. **Record the video** following `docs/DEMO_SCRIPT.md`.
4. ~~Update the submission text.~~ Done 17 Dec 2026: README, JUDGES, landing page and `docs/SUBMISSION_GTM.md` carry live status, traction (18+ testers, users in Europe waiting for mainnet) and verified market figures. Only the video remains, then the CKBoost submission.

## Coding Conventions
- Keep consumer UI clean, fintech-grade (no cluttered crypto jargon on the main screen; put technical Fiber hashes/RPC details in expandable badges or the Judge Inspector).
- Clearly distinguish `LIVE FIBER` vs `SIMULATED` mode in the UI header badge to satisfy hackathon transparency rules.
- Always run `npm run build` before committing or deploying.
- Every Fiber call goes through `gateway.rpc`; never call a node directly, or the Inspector stops being truthful.
- Main screens use plain words ("set aside", "approve and pay", "proof of payment"). Fiber terms belong in the Inspector and on the receipt's technical lines.
- Never return an unsettled preimage from an API route.
