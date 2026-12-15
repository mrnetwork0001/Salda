#!/usr/bin/env node
// Connects the running Fiber nodes and opens the channels Salda needs:
//   two nodes:   milan → lagos
//   three nodes: milan → hub → lagos   (when FIBER_HUB_RPC_URL is set)
//
// Usage: node scripts/fiber/open-channels.mjs [funding in CKB, default 1000]
// The nodes must already be running and funded with testnet CKB.

import { createHash } from "node:crypto";
import { hex, isReady, nodes, rpc, sleep } from "./rpc.mjs";

// A node that listens on 0.0.0.0 announces no address. Nodes on the same machine can
// still reach each other: the p2p port is the RPC port + 1 (8227/8228, 8247/8248), or
// set FIBER_<NAME>_P2P_ADDR (e.g. FIBER_LAGOS_P2P_ADDR) to a full multiaddr.
function localAddress(node) {
  const override = process.env[`FIBER_${node.name.toUpperCase()}_P2P_ADDR`];
  if (override) return override;
  const { hostname, port } = new URL(node.url);
  return `/ip4/${hostname}/tcp/${Number(port) + 1}/p2p/${peerId(node.pubkey)}`;
}

// Tentacle peer id: base58(multihash sha2-256 of the compressed secp256k1 pubkey).
function peerId(pubkeyHex) {
  const digest = createHash("sha256").update(Buffer.from(pubkeyHex.replace(/^0x/, ""), "hex")).digest();
  const bytes = Buffer.concat([Buffer.from([0x12, 0x20]), digest]);
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let n = BigInt("0x" + bytes.toString("hex"));
  let out = "";
  while (n > 0n) {
    out = alphabet[Number(n % 58n)] + out;
    n /= 58n;
  }
  return out;
}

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
  const address = to.info.addresses?.[0] ?? localAddress(to);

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
