# Salda — 2.5-Minute Hackathon Video Demo Script

## 0:00 – 0:25 | The Hook (Founder-Market Fit)
- **Visual:** Clean Salda dashboard (`LIVE FIBER` badge green in header) + brief split-screen of Milan ↔ Lagos channel status.
- **Voiceover:** "I live in Italy and have family back home in Nigeria. Every time I send money home — whether it's €5 for electricity, €300 for a contractor, or contributing to a family Ajo savings circle — traditional rails eat 5% in fees, take hours, and offer zero protection. That's why I built **Salda** on **Nervos Fiber Network**."

## 0:25 – 0:55 | Pillar 1: Instant Micro-Support & Direct Biller
- **Action:** Click **Direct & Drip** tab -> select **IKEDC Electricity (€4.00 / ₦6,800)** -> click **Settle via Fiber**.
- **Visual:** Show `<80ms` settlement toast, live Fiber channel balance updating immediately, and open the **Fiber Inspector** briefly to show the real `new_invoice` + `send_payment` JSON-RPC hash.
- **Voiceover:** "Sending €4 on Wise costs almost €4 in fees. On Salda, it settles over a Fiber payment channel in milliseconds for fractions of a cent — and I can also turn on a €5/day auto-drip so family support lasts all month."

## 0:55 – 1:40 | Pillar 2: Trustless Milestone Escrow (HTLC Hold Invoice)
- **Action:** Click **Milestone Escrow** tab -> create a **€150 Roofing Materials Milestone** -> click **Lock HTLC**.
- **Visual:** Status shows `HELD (HTLC Locked)` with the `payment_hash`. Switch to vendor view -> click **Submit Proof** -> back to sender -> click **Approve & Release**.
- **Voiceover:** "Paying a contractor back home shouldn't require blind trust. Salda uses **Fiber Hold Invoices** to lock the funds off-chain. The vendor sees guaranteed funds, submits proof, and the second I tap Release, Salda reveals the preimage via `settle_invoice` and pays them atomically."

## 1:40 – 2:10 | Pillar 3: Cross-Border Ajo / Esusu Circle
- **Action:** Click **Ajo Circles** tab -> show a 4-member Milan/London/Lagos circle -> trigger final member contribution -> watch the pot settle atomically to Week 1's recipient.
- **Voiceover:** "Finally, millions in Nigeria — and in Indonesia as *Arisan* — save together in rotating circles. Salda lets diaspora and home-country friends run Ajo circles with atomic Fiber settlement and zero bank fees."

## 2:10 – 2:30 | Close & Market Vision
- **Voiceover:** "Salda turns Fiber Network into an invisible, zero-fee financial rail for the $20B+ Europe-Nigeria corridor and beyond. Try the live app at the link below — thank you!"
