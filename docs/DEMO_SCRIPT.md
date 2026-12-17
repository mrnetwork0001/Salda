# Salda — 2.5-minute demo video script

> **The finished film:** [https://www.youtube.com/watch?v=dBUXfV2xMis](https://www.youtube.com/watch?v=dBUXfV2xMis) (2 min 53 s). It was made from this plan, recorded from the live hosted app; its narration and order differ in places (source in `video/`, narration in `video/script.json`).

One story: you live in Milan, your family is in Lagos. Mum needs help with bills, the family house needs a new roof, and the family saves together. Every scene is one of those three goals.

## Before recording

- **Mode.** Record with live nodes (`LIVE FIBER` badge visible) if they are running: run `node scripts/fiber/smoke-test.mjs` first. If you record in simulated mode, the badge says `SIMULATED` and you say so on camera (line at 2:20).
- **Clean data.** Open the Inspector and press **Reset the demo** once in each corridor, so test jobs from development do not show.
- **Three screens.** The laptop is you in Milan. Phone 1 is Chinedu the builder, and Mum for the first scene. Phone 2, or a private browser window, is Amaka, your sister in Lagos. Amaka's window must not share the laptop's browser storage.
- **Prepare the roof job** with the 1-hour window, so nothing refunds mid-take.
- **Check the rates** in `src/lib/corridors.ts` before showing rupiah or ringgit amounts.
- Open the app with `?inspector=1` so the Inspector is one click away.

## 0:00 – 0:15 · The family
- **Screen:** landing page, then **Launch app**. Home shows the three goals.
- **Voice:** "I live in Milan. My mum is in Lagos, we are putting a new roof on the family house, and we save together as a family. Salda handles all three, on Fiber Network."

## 0:15 – 0:35 · Mum asks, you pay
- **Phone 1 (Mum):** `/ask` → Electricity → ₦20,000 → **Ask for ₦20,000**. Send it on WhatsApp, or just show the link.
- **Laptop:** the request appears first on Home, marked **Your move**. Press **Pay €11.70**.
- **Phone 1:** Mum's page turns to **Paid** by itself.
- **Voice:** "Mum asks for the electricity. I pay in one tap, and it arrives in well under a second for about a cent." *(In simulated mode, say "in the demo" or quote the measured time on the receipt.)*
- **Inspector (2 s):** the request's `new_invoice` on the Lagos node, and my node's `send_payment` paying it.

## 0:35 – 1:00 · The key stays on my phone
- **Laptop:** Protected payments → the roof job → stage 1 "Materials delivered" → **Set aside €150**.
- **Screen:** the badge **Release key on this device**. Press **Release key** to show it, then hide it.
- **Voice:** "I set aside a hundred and fifty euros for the materials. The key that pays Chinedu was made here, on my device. Salda only ever sees a fingerprint of it, so Salda can't pay the builder without me. And if nobody approves in time, the money comes back to me automatically. That needs no key."
- **Inspector (3 s):** `new_invoice` with only `payment_hash`; `get_invoice` says `Received`.

## 1:00 – 1:20 · The builder tries to take it early
- **Phone 1 (Chinedu):** open the vendor link. "₦256,500 · Set aside and waiting for you."
- **Action:** press **Try to take it now**. The page shows the guessed key against the lock, then **Refused** and "Nothing moved".
- **Voice:** "Chinedu can see the money is real before he starts. But watch what happens if he tries to take it now. The receiving node, standing in for his, tries to claim it without my key, checks it against the lock and refuses."
- **Inspector (3 s):** **Vendor tries to claim early · refused**: `settle_invoice` → `Hash mismatch`, and the balances unchanged.
- **Phone 1:** take a photo of the delivered materials → **Send proof to customer**.

## 1:20 – 1:50 · Amaka checks from Lagos
- **Voice:** "I can't see the roof from Milan. So I ask my sister Amaka, who lives near the house."
- **Laptop:** in "Ask Amaka to check", press **Copy link** and send it to Phone 2.
- **Phone 2 (Amaka):** the page shows Chinedu's photo, the amount in naira, and **You can approve this payment**. Press **It's done, approve and pay** → **Yes, pay now** → "Thank you, Amaka".
- **Laptop:** the stage shows **Approved by Amaka O.** and the time it took.
- **Voice:** "The key travelled to Amaka inside the link, and only she and I had it. She approves, Chinedu is paid in milliseconds, and Salda never held the key while the money was waiting."

## 1:50 – 2:05 · Proof anyone can check
- **Laptop:** **View receipt** → **Verify**: "It matches. This payment completed."
- **Voice:** "Every payment has a receipt anyone can check. My browser hashes the proof of payment and it matches the payment. It's the same key my phone made."

## 2:05 – 2:20 · Same app, Indonesia
- **Laptop:** switch the header control to **MYR–IDR**. Mum becomes Ibu, amounts are in ringgit and rupiah, the builder is Pak Budi in Surabaya.
- **Action:** Circle → the **Arisan** → **Start round** → **Lock in** for each member (the demo locks in on their behalf from one node). The pot pays only when everyone is in.
- **Voice:** "The same habits exist across Southeast Asia. Switch to Kuala Lumpur and Surabaya, and the family circle is an Arisan. All or nothing: the pot only pays when everyone is in."

## 2:20 – 2:30 · Close
- **Screen:** Home, with the mode badge in view.
- **Voice (live):** "Payments, holds and receipts run on Fiber today. Cash-out to naira and rupiah comes next, with licensed partners. That's Salda."
- **Voice (simulated):** "What you saw ran on our Fiber simulator, which answers the same calls as a real node. Cash-out to naira and rupiah comes next, with licensed partners. That's Salda."

## If a take goes wrong

- **The early claim says "Please wait"**: one try per stage every 5 seconds. Wait and press again.
- **Amaka's page says "You can look, but not approve"**: the link was opened without its `#k=` part, or the stage was set aside again since. Copy the link again from the laptop.
- **No "Approve and pay" on the laptop**: this browser does not hold the stage's key (storage was cleared, or a different browser). Use the window that set it aside.
