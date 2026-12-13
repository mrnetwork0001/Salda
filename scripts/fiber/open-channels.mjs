#!/usr/bin/env node
// Connects the running Fiber nodes and opens the channels Salda needs:
//   two nodes:   milan → lagos
//   three nodes: milan → hub → lagos   (when FIBER_HUB_RPC_URL is set)
//
// Usage: node scripts/fiber/open-channels.mjs [funding in CKB, default 1000]
// The nodes must already be running and funded with testnet CKB.

import { hex, isReady, nodes, rpc, sleep } from "./rpc.mjs";

const fundingCkb = Number(process.argv[2] || 1000);
const list = nodes();

for (const node of list) {
  node.info = await rpc(node.url, "node_info");
  node.pubkey = node.info.pubkey ?? node.info.node_id;
  console.log(`${node.name}: ${node.pubkey} (fnn ${node.info.version}) ${node.info.addresses?.[0] ?? ""}`);
}

for (let i = 0; i < list.length - 1; i++) {
  const from = list[i];
  const to = list[i + 1];
  const address = to.info.addresses?.[0];
  if (!address) throw new Error(`${to.name} reports no listening address to connect to`);

  const existing = (await rpc(from.url, "list_channels", { pubkey: to.pubkey })).channels;
  if (existing.some((c) => isReady(c.state))) {
    console.log(`${from.name} → ${to.name}: channel already ready`);
    continue;
  }

  console.log(`${from.name} → ${to.name}: connecting and opening a ${fundingCkb} CKB channel`);
  await rpc(from.url, "connect_peer", { address });
  await sleep(2000);
  await rpc(from.url, "open_channel", {
    pubkey: to.pubkey,
    funding_amount: hex(BigInt(fundingCkb) * 100_000_000n),
    public: true,
  });

  // The funding transaction has to confirm on CKB, which takes a few minutes.
  for (let waited = 0; ; waited += 10) {
    const { channels } = await rpc(from.url, "list_channels", { pubkey: to.pubkey });
    if (channels.some((c) => isReady(c.state))) break;
    if (waited > 900) throw new Error("Channel was not ready after 15 minutes; check the node logs");
    process.stdout.write(`  waiting for on-chain confirmation (${waited}s)\r`);
    await sleep(10_000);
  }
  console.log(`\n${from.name} → ${to.name}: channel ready`);
}

console.log("\nAll channels are ready. Run: node scripts/fiber/smoke-test.mjs");
