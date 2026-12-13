# Salda — Borderless Diaspora Treasury & Conditional Settlement on Fiber Network

**Salda** (from Italian *saldare* — "to settle") is a consumer-facing cross-border fintech platform built on **Nervos CKB & Fiber Network** for the **Europe ↔ Nigeria** diaspora corridor (and globally expandable to Southeast Asia).

Built for the **Show Me the Use Case: Fiber Network Product Hackathon (December 2026)**.

## What Salda Solves
1. **Direct-to-Biller & Micro-Drip Support:** Send €1–€500 home or pay Nigerian electricity (NEPA), airtime/data, and local merchants in `<1 second` at near-zero fee — plus automated daily micro-allowances (€5/day) that eliminate lump-sum burnout.
2. **Trustless Milestone Escrow (Fiber HTLC Hold Invoices):** Lock payments for contractors, landlords, or suppliers in Nigeria using Fiber Hold Invoices. Funds settle atomically only when proof of delivery is approved — or auto-refund on expiry.
3. **Cross-Border Ajo / Esusu Circles:** Run rotating savings circles (*Ajo/Esusu* in Nigeria, *Arisan* in Indonesia) across Europe and Nigeria with atomic Fiber settlement and zero correspondent bank fees.

## Quick Start
```bash
npm install
cp .env.example .env.local
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

## Documentation
- [CLAUDE.md](./CLAUDE.md) — Engineering guide & sprint checklist for continuing in Claude Code.
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — System architecture & Fiber payment flows.
- [docs/FIBER_INTEGRATION.md](./docs/FIBER_INTEGRATION.md) — Fiber Network Node (FNN) RPC setup & Hold Invoice specs.
- [docs/SUBMISSION_GTM.md](./docs/SUBMISSION_GTM.md) — Market research, PMF, GTM, and CKBoost submission package.
- [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md) — 2.5-minute hackathon video demo script.

## Live vs. Simulated Mode
Because there is no shared public LSP for the hackathon, Salda supports two transparent modes:
- **`SALDA_FIBER_MODE=live`**: Connects directly to your local or VPS Fiber Network Nodes (`fnn`) via JSON-RPC.
- **`SALDA_FIBER_MODE=sim`**: Deterministic local simulation of Fiber channels, HTLC preimages, and latency for the publicly hosted web interface.
