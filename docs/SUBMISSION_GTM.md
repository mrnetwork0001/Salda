# Salda — submission and go-to-market

## 1. Summary
**Send €4 home to Lagos in under a second, or set aside €150 for a builder, released only when you approve.**

The release key is made on your phone, so Salda itself cannot pay the builder. A sister in Lagos can approve for you, and refunds need no key. It runs today on live Fiber nodes on CKB testnet: [salda.mrnetwork.tech](https://salda.mrnetwork.tech).

## 2. Status, traction, and what is real
**Status.** Built, deployed and running on live Fiber testnet nodes. Demo video: [YouTube](https://www.youtube.com/watch?v=dBUXfV2xMis).

**Traction.**
- We have shown Salda running on Fiber testnet to **more than 18 people** and collected their feedback and suggestions.
- We have **users in Europe ready to start using Salda as soon as Salda goes live on Fiber mainnet**.

**Running live** (hosted app, five `fnn` nodes on CKB testnet: sender, routing hub, recipient, the builder's node (run by Salda for this demo) on v0.10.1, and a Fiber LSP on v0.11.0-rc1):
- Instant payments, bills and a daily stream: a send arrives in about 30–90 ms (usually 60–80).
- Multi-stage protected payments: the release key is made and kept in the sender's browser, Salda receives only its hash, and the stage refunds automatically at its deadline without the key. Approval pays the builder's node in about 75 ms.
- The builder's no-login page with photo proof, and a "Try to take it now" button: the node is asked to release the money with a guessed key and refuses (`Hash mismatch`).
- A trusted checker approving through a no-login link that carries the release key after the `#`.
- Payment requests, all-or-nothing savings-circle rounds, two corridors (Europe → Nigeria, Malaysia → Indonesia), verifiable receipts, the Fiber Inspector and a guided tour.
- Your own wallet: a channel whose keys stay in the browser, through Salda's Fiber LSP, funded from Salda's test CKB or from a connected wallet (JoyID, MetaMask, Rabby, UTXO Global, OKX, UniSat, or email / Google through Privy).
- Live exchange rates (ExchangeRate-API); Nigerian airtime and data through a live ClubKonnect account (capped at ₦1,000 a send, ₦2,000 a day).

**What testnet changes:**
- The money is testnet CKB, shown in euros at €1 = 1 CKB; it has no market value. Mainnet settles in a stablecoin channel (supported in code).
- Bank cash-out in naira or rupiah is not paid out on testnet (shown as "Ready to cash out"); on mainnet it goes through a licensed partner. Electricity tokens run in VTpass's test mode.
- Each visitor starts with €300 of test money on Salda's sender node; the family and circle members are one story so one person can try every feature.

**Limits:**
- No accounts or KYC yet.
- For visitors without their own wallet, the balance is on a node Salda runs. The release key protects money that is set aside; your own wallet removes Salda from the channel entirely.
- The circle, instant payments and payment requests use secrets made by Salda's server; for the circle, Salda decides when to release the pot.
- The checker link works for anyone who holds it. It is shared through the phone's own share menu.
- The release key and own-wallet logic are served by Salda; a production version would keep them in an installed app or wallet.

## 3. Who it is for
- **First users:** people in Europe supporting family and funding projects in Nigeria; users there are ready to start on mainnet. Nigeria received about $20.9B in remittances in 2024 (World Bank data, as reported by Nairametrics), roughly a third of Sub-Saharan Africa's total.
- **Next: Indonesia, and the Arisan.** The app already runs a Malaysia → Indonesia corridor (Kuala Lumpur → Surabaya, ringgit to rupiah) in which the family circle is an *Arisan*, the rotating savings group many Indonesian families already run. Malaysia is the largest source of remittances from Indonesian migrant workers: about US$3.5 billion in the first nine months of 2024, ahead of Saudi Arabia, Taiwan, Hong Kong and South Korea (Bank Indonesia data, as reported by [Databoks](https://databoks.katadata.co.id/en/employment/statistics/67b2fdd4b8115/migrant-workers-send-increasing-amounts-of-money-to-indonesia)). The same three habits carry over: small, frequent sends home; paying for building work back home; and saving together. Rupiah payout would need a licensed Indonesian partner.
- **After that:** other corridors with the same habits, such as *Paluwagan* in the Philippines.

## 4. The problems
1. **Cost.** The global average cost of sending $200 is 6.49% (World Bank Remittance Prices Worldwide, Q1 2025), and Sub-Saharan Africa is the most expensive region to send to, at 8.78%. Specialist apps are cheaper than banks, but fixed minimums still make very small, frequent transfers impractical.
2. **Trust.** Money sent for construction, rent or supplies is spent before the sender can see any result. There is no mainstream consumer escrow for this.
3. **Coordination.** Cross-border savings circles run on WhatsApp and bank transfers, and one late member stalls the round.

## 5. Why Fiber
- **Payment channels:** sub-second payments at a fee that makes €0.50 transfers and daily streams reasonable.
- **Hold invoices:** conditional payment without a smart contract or on-chain fee per escrow. This is the feature the product is built around. Because a hold invoice is created from a hash alone, the key that releases it can be made and kept on the sender's phone, and the node itself refuses anyone without it.
- **Stablecoin (UDT) channels:** the path to settling in a dollar stablecoin rather than CKB.

## 6. Business model
- 0.25–0.40% service fee on settled payments.
- 0.5% on released protected payments; nothing on refunds.
- Routing fees earned by Salda's hub node.

Honest comparison: these sit on top of a payout partner's fee for the naira leg, which we do not control yet. The pitch is not "free"; it is "much cheaper for small amounts, and protected".

## 7. Go to market
1. **Start with the users already waiting.** The people in Europe ready for mainnet, and the 18+ testers, are the first cohort; then 50–100 more through Nigerian community associations and student groups in Italy.
2. **Protected payments as the wedge.** It solves a problem no remittance app addresses, and every job brings a vendor in Nigeria onto the product.
3. **Circles as the loop.** One organiser invites the whole circle.
4. **SEA expansion** with a licensed local payout partner, starting with Arisan in Indonesia. The Malaysia → Indonesia corridor is already in the app.

## 8. Roadmap
- **Month 1–2:** production hub node, stablecoin channels, accounts, and moving the sender's node or wallet to the sender's side (the release key already is).
- **Month 3–4:** licensed NGN payout partner, first biller integrations, KYC tiers.
- **Month 5–6:** public pilot Italy/UK → Nigeria; Indonesia pilot.

## 9. Risks we know about
- **Regulation:** moving money for others needs a licence or a licensed partner in both the EU and Nigeria.
- **Liquidity:** the recipient side needs inbound channel capacity; a hub has to fund it.
- **Last mile:** the value to a family is naira in a bank or wallet, which depends on the payout partner.
