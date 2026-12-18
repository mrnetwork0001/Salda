// Checks on the public CKB testnet that the funding transaction of each of Salda's
// Fiber channels is committed on chain. No keys, nothing to install.
//
//   node scripts/evidence/verify-channels.mjs
//   CKB_RPC=https://testnet.ckb.dev/rpc node scripts/evidence/verify-channels.mjs

const RPC = process.env.CKB_RPC || "https://testnet.ckb.dev/rpc";
const EXPLORER = "https://testnet.explorer.nervos.org/transaction/";

/** The channels listed in the README ("What runs live"). */
const CHANNELS = [
  ["Milan ↔ Lagos", "0x24d6cc68eb303970b650de56e916165829def19cc15fc2ef8351edc01e8038d5"],
  ["Milan ↔ hub", "0xdb12d1f7941af8d98e9329af470f26bca32ae1cc8a5c3e2532a45f385c5548e4"],
  ["Hub ↔ Lagos", "0x16a90a37756fe9d24f5214e44ef09ca5138278d45a57a17e9d76357dadea6b89"],
  ["Hub ↔ Chinedu", "0x099c2751b6051c1b475b80f1b9d7ed7d11abaa2982a8da092a18483469b4c583"],
  ["Hub ↔ LSP", "0x5780962a287fd146284d07624144bdceac80f53038b6f1b50bc74d99aa408af8"],
];

const rpc = async (method, params) => {
  const res = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  const body = await res.json();
  if (body.error) throw new Error(body.error.message);
  return body.result;
};

let passed = 0;
for (const [name, hash] of CHANNELS) {
  try {
    const tx = await rpc("get_transaction", [hash]);
    const status = tx?.tx_status?.status ?? "unknown";
    let when = "";
    if (tx?.tx_status?.block_hash) {
      const header = await rpc("get_header", [tx.tx_status.block_hash]);
      when = ` block ${Number(BigInt(header.number)).toLocaleString("en-GB")}, ${new Date(Number(BigInt(header.timestamp))).toISOString()}`;
    }
    const capacity = (tx?.transaction?.outputs ?? []).reduce((s, o) => s + BigInt(o.capacity), 0n);
    const ok = status === "committed";
    if (ok) passed++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name.padEnd(14)} ${status}${when}, outputs ${(Number(capacity) / 1e8).toLocaleString("en-GB")} CKB  ${EXPLORER}${hash}`);
  } catch (err) {
    console.log(`FAIL ${name.padEnd(14)} ${err.message}`);
  }
}
console.log(`\n${passed} of ${CHANNELS.length} funding transactions committed on CKB testnet (${RPC})`);
process.exit(passed === CHANNELS.length ? 0 : 1);
