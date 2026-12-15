# Fiber LSP: the path to a non-custodial Salda

Status: researched, not built. Salda's demo stays on its four fnn v0.10.1 testnet nodes until the hackathon deadline.

## The gap it closes

Today Salda's server runs every Fiber node, so a sender's balance that is not set aside sits on a node Salda controls. Money that is set aside is already protected: the release key is made in the sender's browser and Salda only sees its hash.

Fiber LSP (Hosted LSP, from fnn v0.11.0) lets one always-online server run a public trampoline node plus a private "user node" (tenant) for each customer, while each customer's channel signing keys stay in their own wallet. The LSP prepares what needs signing; the wallet's SDK checks it and signs. The LSP cannot sign a channel update for the user, and if an invoice is created from a hash only, it cannot settle it either.

For a browser app like Salda, [fiber-lsp-sdk](https://github.com/joii2020/fiber-lsp-sdk-ts) (TypeScript, Rust signer compiled to WebAssembly) does the wallet side.

## How Salda would map onto it

| Salda today | With Fiber LSP |
|---|---|
| Salda hub node (routing) | The LSP's public trampoline node |
| Milan node holds every sender's money | Each sender is a tenant with a private channel to the hub, signed from their browser |
| Guest wallet, a test allowance on Salda's node | The sender funds their own channel from their own CKB wallet (JoyID, through CCC) |
| Release key made in the browser; hold invoice created from its hash | Unchanged. LSP invoices are also created from `payment_hash` only, and the wallet keeps the preimage |
| Background engine settles and refunds | The wallet resumes pending signing requests when it comes back online; the LSP holds incoming payments for up to 24 hours by default |

## What it would take

- **Upgrade every node together** to fnn v0.11.0 (rc1 or later; testnet and devnet only for now). fnn v0.10.1 cannot decode hosted invoices, so mixed versions break payments.
- **LSP server setup:** enable the `lsp` service, a Biscuit key pair for RPC tokens, an operator token kept only on Salda's backend, and optionally a WebSocket listener for signing pushes.
- **A registration endpoint** on Salda's backend: the browser signs a registration proof, the backend submits it with the operator token and returns the tenant token.
- **A trusted CKB data source** for the SDK (a CKB RPC or light client independent of the LSP).
- **Channel funding:** at least 200 CKB per user channel plus fees. The hub contributes 100 CKB by default, which leaves it nothing to send to the user, so Salda must fund the hub side generously to deliver incoming payments.
- **Wallet care:** encrypted browser storage (HTTPS), backups of the root key and signer store, never restoring an old signer snapshot (nonce reuse exposes keys), and some plain CKB left outside channels for watchtower claims.
- **Signing UX:** automatic approval only for verified commitment updates; explicit confirmation for opening, closing and settlement.

## Plan

1. Before 18 Dec 2026: no change to the live demo. Describe this as the roadmap answer to "who holds the money" in the submission.
2. After the hackathon: run a separate v0.11 LSP node on testnet beside the current nodes, add a "use my own wallet" mode with fiber-lsp-sdk, and keep guest wallets for first-time visitors.
3. Then move the hub, recipient and builder nodes to v0.11 and retire the custodial sender node.

## Sources

- joii2020, "Fiber LSP — The last piece of the puzzle for mobile wallets", Nervos Talk, 2 Dec 2026, and the follow-up of 7 Dec 2026 introducing the TypeScript SDK.
- [fiber-lsp-sdk-ts](https://github.com/joii2020/fiber-lsp-sdk-ts) and its integration guide (`docs/integration.md`); npm `fiber-lsp-sdk` 0.1.1.
- [Fiber releases](https://github.com/nervosnetwork/fiber/releases): v0.11.0-rc1 (27 Nov 2026), rc2 (2 Dec 2026).
