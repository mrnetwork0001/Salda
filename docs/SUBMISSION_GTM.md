# Salda — submission and go-to-market

## 1. Summary
**Send €4 home to Lagos in under a second, or set aside €150 for a builder, released only when you approve.**

The release key is made on your phone, so Salda itself cannot pay the builder. A sister in Lagos can approve for you, and refunds need no key.

*(Word count of the tagline: 21. "Under a second" is what Fiber channel payments are designed for; the build has measured it only in the simulator so far. Replace it with the live figure once the nodes run.)*

## 2. What is working, and what is simulated
Required by the hackathon rules, and repeated in the app itself.

- **Working (tested in simulated mode):**
  - Instant payments and a 30-payment daily stream.
  - Multi-stage protected payments: the release key is made and kept in the sender's browser, Salda receives only its hash, and the stage refunds automatically at its deadline without the key.
  - The builder's no-login page with photo proof, and a "Try to take it now" button where the recipient node is asked to release the money with a guessed key and refuses.
  - A trusted checker: a relative at home approves a stage through a no-login link that carries the release key after the `#`.
  - Payment requests: Mum asks with a link, the sender pays in one tap.
  - All-or-nothing savings-circle rounds.
  - Two corridors: Europe → Nigeria (*Ajo / Esusu*) and Malaysia → Indonesia (*Arisan*).
  - Publicly verifiable receipts, a Fiber Inspector showing raw JSON-RPC and channel balance changes, and a guided tour.
- **Running on live Fiber nodes:** two `fnn` v0.10.1 nodes on CKB testnet with a direct 2,000 CKB channel ([funding transaction](https://testnet.explorer.nervos.org/transaction/0x24d6cc68eb303970b650de56e916165829def19cc15fc2ef8351edc01e8038d5)). Every feature was run through the app on them: payments arrive in about 25 ms, and the builder's early claim is refused by the node itself (`Hash mismatch`). Not yet live: a routing hub between the nodes, and stablecoin (RUSD) channels.
- **Simulated:** cash-out to naira or rupiah, biller delivery, and exchange rates (fixed indicative figures). The public demo may run on the built-in simulator; the header badge says which.
- **Limits:**
  - No accounts or KYC.
  - Salda's server runs both Fiber nodes, so the sender's unheld balance is on a node Salda controls. The release key protects money that is set aside.
  - The savings circle, instant payments and payment requests still use secrets made by Salda's server; for the circle, Salda decides when to release the pot.
  - The checker link works for anyone who holds it. It is shared through the phone's own share menu, so it goes to WhatsApp without passing through a web server.
  - No sign-in in the demo: protected jobs are bound to the device that created them, but sends, the circle and request links are open to anyone who reaches the app (request payments capped at €500 a day).
  - The release key is made by code Salda serves; a production version would keep it in an installed app or wallet.

## 3. Who it is for
- **First users:** Nigerians in Europe supporting family and funding projects at home. Nigeria receives roughly $20B a year in remittances from all countries combined (World Bank); Europe is a share of that, led by the UK and Italy. *(Verify the current figure and, if possible, a Europe-only number before submitting.)*
- **Next: Indonesia, and the Arisan.** The app already runs a Malaysia → Indonesia corridor (Kuala Lumpur → Surabaya, ringgit to rupiah) in which the family circle is an *Arisan*, the rotating savings group many Indonesian families already run. Malaysia and Hong Kong are among the places many Indonesian migrant workers send money home from. *(Verify before submitting, from Bank Indonesia or World Bank data: the main sending countries, the size of Indonesia's remittance inflows, and the share from Malaysia.)* The same three habits carry over: small, frequent sends home; paying for building work back home; and saving together. Rupiah payout would need a licensed Indonesian partner.
- **After that:** other corridors with the same habits, such as *Paluwagan* in the Philippines.

## 4. The problems
1. **Cost.** The global average cost of sending $200 is 6.49% (World Bank Remittance Prices Worldwide, Q1 2025), and Sub-Saharan Africa is the most expensive region to send to. Specialist apps are cheaper than banks, but fixed minimums still make very small, frequent transfers impractical.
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
1. **Founder-led seeding, Italy ↔ Lagos.** 50–100 users through Nigerian community associations and student groups in Milan, Rome and Bologna.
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
