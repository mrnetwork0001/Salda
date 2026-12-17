# Salda for judges

A two-minute path through the app, what to look for, and exactly what is real.

- **Hosted demo:** [salda.mrnetwork.tech](https://salda.mrnetwork.tech) — live Fiber testnet nodes (LIVE FIBER badge)
- **Video (2 min 53 s):** [YouTube](https://www.youtube.com/watch?v=dBUXfV2xMis), recorded from the hosted app ([script](docs/DEMO_SCRIPT.md))
- **Mode of the hosted demo:** `LIVE FIBER`, shown in the header of every screen and on every receipt: real `fnn` nodes answer every Fiber call. (Run locally without nodes, the same app shows `SIMULATED`.)

> **Live on five Fiber testnet nodes (17 Dec 2026).** Sender (Milan), routing hub, recipient (Lagos), the builder's node (Chinedu, run by Salda for this demo) on fnn v0.10.1, and a Fiber LSP on fnn v0.11.0-rc1, joined by real channels (funding transactions listed in the [README](README.md#what-runs-live)). Through the app's own buttons on the hosted site: a send arrives in about 30–90 ms (usually 60–80); a protected stage is set aside, the builder's early claim is refused by the node itself (`settle_invoice` → `Hash mismatch`), and approval pays the builder's node in about 75 ms; a cancelled stage comes back; a circle round pays out; Mum's request is paid; the daily stream pays each day. Your own wallet: a channel funded from a connected wallet opens in about 80 s with one signature, and its sends arrive in about 12 s over the internet.

## The story

You live in Milan. Your family is in Lagos. You have three goals: everyday support for Mum, a new roof on the family house (builder: Chinedu), and a family savings circle (*Ajo*). Switch the corridor and the same app becomes Kuala Lumpur → Surabaya, with Ibu, builder Pak Budi, checker Siti and an *Arisan* circle.

## The two-minute path

Start at **`/app?tour=1`**, or press **Take the tour** in the app. The tour has 11 stops that follow the same story: it switches tabs and spotlights each screen, but it never presses a payment button. You do that, following the steps below. To skip the tour, open `/app?inspector=1` instead. The tour stays in the active corridor; the switch to Indonesia is step 7.

1. **Send (15 s).** Open **Send money**, pick Electricity, send €4. It arrives in milliseconds; on the direct channel there is no routing fee.
   - *Inspector:* open the action. You will see `new_invoice` on the Lagos node, `send_payment` on the Milan node, `get_payment`, and the channel balances before and after. The `new_invoice` preimage is shown as hidden until the payment settles.

2. **Set aside money for the roof (25 s).** Open **Protected payments**, open the roof job, or create it (the form is pre-filled with Chinedu and Amaka; choose the 1-hour window so it does not refund while you look), and press **Set aside €150**. The 2-minute window is there if you want to watch the automatic refund.
   - The stage shows **Release key on this device**. Press **Release key** to see it. That key was made in your browser. Salda's server never received it.
   - *Inspector:* the `new_invoice` request carries only `payment_hash`, no preimage. `get_invoice` returns `Received`: the Lagos node is holding the money and cannot claim it.
   - *Optional check:* in your browser's dev tools, `localStorage["salda.releaseKeys"]` holds the key. Hash it with SHA-256 and you get the stage's `paymentHash`.

3. **The builder tries to take it early (15 s).** Press **Open vendor view** (no login; this is Chinedu's page). Under the set-aside stage, press **Try to take it now**.
   - The recipient node is asked to release the money with a random key and refuses. The page shows **Refused**, "Nothing moved", and the money still set aside.
   - *Inspector:* the action **Vendor tries to claim early · refused** shows `settle_invoice` failing with `Hash mismatch (code -32000)`, a `get_invoice` read-back still `Received`, and zero change in every balance. The random guess appears in the log labelled "vendor's guessed key".

4. **Amaka checks the roof from Lagos (20 s).** Back on the stage, press **Copy link** in the "Ask Amaka to check" panel and open it in a private window. This is what your sister sees: the builder's photo if he sent one, the amount in naira, and "You can approve this payment". Press **It's done, approve and pay**, then **Yes, pay now**.
   - The release key travelled in the link after the `#`, which the browser does not send when the page loads. It was sent only when Amaka approved, and checked against the stage's hash before anything was paid.
   - The stage shows "Approved by Amaka O." and the receipt title ends "· approved by Amaka O.".

5. **Verify the receipt (10 s).** Press **View receipt**, then **Verify**. Your browser hashes the proof of payment (the preimage) and compares it with the payment hash: "It matches. This payment completed." For a protected stage, that preimage is the key your browser made in step 2.

6. **Mum asks, you pay (20 s).** In **Send money**, open **Mum's page** from the "Let Mum ask you" card (that link carries your wallet; a bare `/ask` opened elsewhere asks a different guest). Ask for ₦20,000 for electricity. The request appears in the app as "Your move". Press **Pay**; Mum's page turns to Paid on its own.
   - *Inspector:* asking created a `new_invoice` on the Lagos node; paying is `send_payment` of that invoice string, as any Fiber wallet would pay it.

7. **Switch to Indonesia (15 s).** Use the corridor switch in the header (EUR–NGN / MYR–IDR), or open `/app?corridor=my-id`. Amounts become RM and Rp, Mum becomes Ibu, the builder Pak Budi, the checker Siti in Surabaya, and the circle is the **Arisan**: it pays out only when every member has locked in their share. Switch back with the same control.

8. **Keep the keys yourself (optional, about 2 minutes).** Open **Your own wallet** in the sidebar. Press **Make my wallet**, **Send me test CKB**, then **Open my channel**. Your browser makes a CKB key, funds its own Fiber channel to Salda's LSP node, and signs every channel update itself.
   - Or, at step 2, choose **Use your own wallet** and **Connect wallet**: JoyID, MetaMask, UTXO Global, OKX, UniSat, or **Email or Google** (Privy makes a wallet for you). Fund it with **Send test CKB to this wallet**, then **Open my channel from <wallet>**: the wallet signs once, and the CKB goes back to it when the channel closes.
   - Then in **Send money**, choose **Pay from: Your own wallet** and send €1. It arrives in about 12 seconds on the hosted app (each channel update is signed in your browser and travels over the internet). In **Protected payments**, **Set aside from your own wallet** locks a stage from your channel; cancelling sends it back there.
   - *Inspector:* these calls appear on the **Salda LSP** node, marked "from your own wallet, signed in your browser". Details: [docs/FIBER_LSP.md](docs/FIBER_LSP.md).

## What to look for in the Inspector

- Every Fiber call the app made, grouped by the action that made it, with the exact JSON-RPC request and response and how long it took.
- The channel balance before and after each action. A set-aside shows money leaving the spendable balance. A refund shows it coming back. The early claim shows no change at all.
- Unsettled preimages never appear. Protected stages have no server-side preimage to show.

## What is real, and what is testnet

| | Status |
|---|---|
| Fiber calls (`new_invoice`, `send_payment`, `get_payment`, `get_invoice`, `settle_invoice`, `cancel_invoice`, `list_channels`, `node_info`) | **Real**, on five live `fnn` testnet nodes, all through `gateway.rpc` |
| Money | Testnet CKB, shown in euros at €1 = 1 CKB. **Testnet CKB has no market value.** Stablecoin (UDT) channels are supported in code (`SALDA_ASSET=UDT`) for mainnet. |
| Release key on the sender's device | **Real**: made with Web Crypto in your browser; only its hash reaches the server |
| Your own wallet and connected wallets | **Real**: channel keys in your browser through a Fiber LSP; JoyID, MetaMask/Rabby (EIP-6963), UTXO Global, OKX, UniSat, or email / Google through Privy |
| Receipts | **Real** SHA-256 verification in your browser |
| Exchange rates | **Live**, from ExchangeRate-API, with source and time on every screen |
| Nigerian airtime and data | Bought through a **live** ClubKonnect account, capped at ₦1,000 a send and ₦2,000 a day |
| Electricity tokens | VTpass in its **test mode**: a test token, no real electricity |
| Cash-out to a naira or rupiah bank account | **Not paid out on testnet**: the money arrives on the recipient's side and shows "Ready to cash out". On mainnet, a licensed partner (Flutterwave, Xendit; both written in code). |
| Visitor balance | Each browser starts with €300 of test money on Salda's sender node, so you can try everything without a wallet |
| The people in the story and the circle | One family story so one person can try every feature. The other circle members are **demo members**: their shares are paid from Salda's demo funds, and every contribution is a real hold payment from the sender node |
| The builder's node (Chinedu) | A real `fnn` node, but **run by Salda** for this demo; a real builder would run their own or use an LSP |
| Landing page animations | **Illustrations** with example amounts, labelled as such; the app itself shows live figures |
| Keeping the shared channel usable | When the recipient side holds more than €400, the Lagos and Chinedu nodes pay the surplus back to the sender node (`src/lib/recycle.ts`). These are real Fiber payments made in the background, outside any action, so they are not listed under an action in the Inspector; on mainnet a cash-out partner takes the money out instead |
| Accounts, sign-in, KYC | None yet |

## Where trust sits

- **Protected payments: Salda cannot pay the builder on its own.** The release key for each stage is made and kept in the sender's browser. Salda's server sees only its hash until someone holding the key approves. **Refunds need no key:** cancelling, or the deadline, returns the money without it. Salda can always send held money back to the sender, but it cannot send it to anyone else.
- **The checker link is the key.** Anyone holding the full link can approve that one stage. **Send the link** uses the phone's own share menu (or copies the message), so the key goes straight to WhatsApp on the device and not through a web address. The checker page removes the key from its address bar once read.
- **Keys live in one browser.** Clear its storage or change device and the stage can only be cancelled, unless you paste the key back (copy it first from the "Release key" panel).
- **The circle, instant payments, daily support and payment requests still use secrets made by Salda's server.** For the circle, Salda decides when to release the pot.
- **A guest wallet sits on Salda's sender node.** For guests, the channel balance is on a node Salda controls, and the release key protects only money that is set aside. **With Your own wallet, it does not:** the channel is signed only by your browser, through Salda's Fiber LSP (fnn v0.11 release candidate, testnet). The circle, requests and the daily stream still use the guest path.
- **Salda serves the page that makes the key.** A dishonest operator could change that code; a production version would keep the key logic in an installed app or wallet.
- **No sign-in.** The demo is open so you can use it from a link. Anyone who reaches the app acts as the sender for sends, the circle and requests. A protected job is bound to the device that created it: only that browser can set its stages aside, cancel them, change the checker or see the builder's and checker's links. A stage already set aside can only be paid with its key. Request links can be paid by whoever holds them, up to €500 a day in total.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#where-trust-sits).

## Resetting between runs

On the hosted site there is nothing to reset: each browser gets its own guest wallet, so a private window starts a fresh run with its own €300. Running locally in simulated mode (`SALDA_FIBER_MODE=sim`), **Reset the demo** in the Inspector clears the active corridor's data in `./data`.
