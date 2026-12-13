# Salda — submission and go-to-market

## 1. Summary
**Salda** is a consumer payments app for the Europe → Nigeria corridor built on **Nervos CKB and Fiber Network**. It does three things the diaspora already does informally: sends small amounts home, pays for work back home, and runs rotating savings circles. Fiber makes the first cheap enough to do daily, and makes the second and third safe by holding money until a condition is met.

## 2. What is working, and what is simulated
Required by the hackathon rules, and repeated in the app itself.

- **Working:** instant payments; a 30-payment daily stream; multi-stage protected payments with vendor photo proof, approval and automatic refund; all-or-nothing savings-circle rounds; publicly verifiable receipts; a Fiber Inspector showing raw JSON-RPC and channel balance changes.
- **Simulated:** naira cash-out, biller delivery, and exchange rates. The public demo may run on the built-in simulator; the header badge says which.
- **Limits:** no accounts or KYC; Salda's server holds the release key for protected payments.

*(Update this section with the live-node status before submitting.)*

## 3. Who it is for
- **First users:** Nigerians in Europe supporting family and funding projects at home. Nigeria receives roughly $20B a year in remittances from all countries combined (World Bank); Europe is a share of that, led by the UK and Italy. *(Verify the current figure and, if possible, a Europe-only number before submitting.)*
- **Next:** Southeast Asian corridors with the same habits, including rotating savings circles (*Arisan* in Indonesia, *Paluwagan* in the Philippines).

## 4. The problems
1. **Cost.** The global average cost of sending $200 is 6.49% (World Bank Remittance Prices Worldwide, Q1 2025), and Sub-Saharan Africa is the most expensive region to send to. Specialist apps are cheaper than banks, but fixed minimums still make very small, frequent transfers impractical.
2. **Trust.** Money sent for construction, rent or supplies is spent before the sender can see any result. There is no mainstream consumer escrow for this.
3. **Coordination.** Cross-border savings circles run on WhatsApp and bank transfers, and one late member stalls the round.

## 5. Why Fiber
- **Payment channels:** sub-second payments at a fee that makes €0.50 transfers and daily streams reasonable.
- **Hold invoices:** conditional payment without a smart contract or on-chain fee per escrow. This is the feature the product is built around.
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
4. **SEA expansion** with a licensed local payout partner, starting with Arisan in Indonesia.

## 8. Roadmap
- **Month 1–2:** production hub node, stablecoin channels, release key held on the sender's device, accounts.
- **Month 3–4:** licensed NGN payout partner, first biller integrations, KYC tiers.
- **Month 5–6:** public pilot Italy/UK → Nigeria; Indonesia pilot.

## 9. Risks we know about
- **Regulation:** moving money for others needs a licence or a licensed partner in both the EU and Nigeria.
- **Liquidity:** the recipient side needs inbound channel capacity; a hub has to fund it.
- **Last mile:** the value to a family is naira in a bank or wallet, which depends on the payout partner.
