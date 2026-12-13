# Salda — 2.5-minute demo video script

Record with **live nodes** (`LIVE FIBER` badge visible) and a phone beside the laptop for the vendor view. Run `node scripts/fiber/smoke-test.mjs` first. If you have to record in simulated mode, say so on camera.

## 0:00 – 0:20 · The problem
- **Screen:** landing page hero.
- **Voice:** "I live in Italy and my family is in Nigeria. Sending money home costs around six percent on average, and when I pay a builder back home I just have to hope the work gets done. Salda fixes both, on Fiber Network."
- Click **Launch app**.

## 0:20 – 0:45 · Send (instant payment)
- **Action:** Send tab → Electricity → €4 → **Send**.
- **Screen:** "€4.00 arrived in N ms", balance drops.
- **Voice:** "Four euros for the electricity meter, there in a fraction of a second. The fee is a fraction of a cent."
- Open the **Inspector**, expand the action: point at `new_invoice`, `send_payment` and the balance before/after.

## 0:45 – 1:35 · Protected payment (the centrepiece)
- **Action:** Protected tab → create the roof job (2-minute window) → **Set aside €150**.
- **Phone:** open the vendor link. "₦256,500 guaranteed and waiting for you."
- **Voice:** "The builder sees the money is real before starting, but can't touch it. This is a Fiber hold invoice."
- **Phone:** take a photo → **Send proof**.
- **Laptop:** photo appears → **Approve and pay**. Phone shows "Paid".
- **Voice:** "I approve, the secret is revealed, and he is paid instantly."
- **Action:** set aside stage 2 and let the countdown run out (cut ahead). It flips to **Returned**.
- **Voice:** "And if I don't approve in time, it comes back to me automatically."

## 1:35 – 1:55 · Verifiable receipt
- **Action:** View receipt → **Verify**.
- **Voice:** "Every payment has a receipt anyone can check. The browser hashes the proof of payment and it matches. No need to trust us."

## 1:55 – 2:15 · Daily support and the circle
- **Action:** Start 30 days of €5 a day; squares fill in.
- **Voice:** "Thirty separate payments. Only payment channels make that affordable."
- **Action:** Circle tab → start round → lock in all three. Pot pays out.
- **Voice:** "And our Ajo circle is all or nothing: the pot only pays when everyone is in."

## 2:15 – 2:30 · Close
- **Screen:** landing page "What's real" section.
- **Voice:** "Payments, holds and receipts run on Fiber today. Cash-out to naira is the next step, with a licensed partner. That's Salda."
