# Salda — CKBoost Hackathon Submission & Go-To-Market Package

## 1. Project Summary
**Salda** is a borderless diaspora treasury, conditional milestone escrow, and rotating savings (**Ajo / Esusu**) platform built on **Nervos CKB & Fiber Network**. Starting with the **Europe ↔ Nigeria** corridor, Salda replaces 4–6% remittance fees, slow bank settlements, and blind trust with sub-second, near-zero-fee Fiber payment channels and cryptographic HTLC escrows.

## 2. Target Audience & Market Research
- **Primary Audience:** The **2M+ Nigerian diaspora in Europe** (Italy, UK, Germany, France, Netherlands) sending **$20B+/year** home to family, landlords, contractors, and local merchants.
- **Expansion Audience:** **Southeast Asian diaspora & gig-economy corridors** (Indonesia, Philippines, Vietnam) where the exact same pain points exist — including rotating savings circles (**Arisan** in Indonesia, **Paluwagan** in the Philippines).
- **Validated Pain Points:**
  1. Traditional rails (Wise, Remitly, Western Union) charge 3–6% effective FX + transfer fees and make €2–€10 urgent micro-transfers economically unviable.
  2. Diaspora senders frequently lose money when funding home construction, medical bills, or suppliers without milestone escrow.
  3. Cross-border Ajo/Esusu circles run on WhatsApp break down due to bank fees, FX delays, and late-payer risk.

## 3. Product-Market Fit & Why Fiber Network
- **Why L1 blockchains fail here:** High gas fees and 10s–60s block times ruin €3 electricity payments and daily €5 allowance drips.
- **Why Fiber Network wins:**
  - Sub-100ms off-chain finality with sub-cent fees.
  - Native **HTLC Hold Invoices** enable trustless milestone escrow with zero smart-contract gas overhead.
  - Native **CKB + UDT/stablecoin** support allows dollar/euro-pegged settlement.

## 4. Business Model & Unit Economics
- **LSP Liquidity & Routing Spread:** 0.25%–0.40% per settled cross-border flow (10x cheaper than 4–6% incumbents).
- **Biller & Merchant Settlement Fee:** 0.5% paid by Nigerian utilities/merchants for instant settlement.
- **Escrow Protection Fee:** 0.5% on released HTLC milestone escrows (free if refunded).

## 5. User Acquisition & Go-To-Market Strategy
1. **Founder-Led Diaspora Seeding (Italy ↔ Lagos):** Onboard 50–100 Nigerian diaspora students and professionals in Milan, Rome, and Bologna via community associations and WhatsApp groups.
2. **Viral Ajo / Esusu Loop:** 1 circle organizer invites 6–10 friends across Europe and Nigeria -> organic 8x viral coefficient per active organizer.
3. **SEA Corridor Expansion:** Partner with regional VCs and licensed local off-ramps to launch the **Arisan + Micro-Remittance** corridor in Indonesia.

## 6. Roadmap
- **Month 1–2 (Post-Hackathon):** Production Fiber LSP node deployment + UDT stablecoin (RUSD/USDT) liquidity pools + mobile PWA.
- **Month 3–4:** Licensed NGN off-ramp & direct biller API integration (electricity, airtime, tuition) + KYC tiering.
- **Month 5–6:** Public launch in Italy/UK ↔ Nigeria corridor + Indonesia Arisan pilot.
