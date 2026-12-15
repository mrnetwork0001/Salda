#!/usr/bin/env node
// Connects the running Fiber nodes and opens the channels Salda needs:
//   two nodes:   milan → lagos
//   three nodes: milan → hub → lagos   (when FIBER_HUB_RPC_URL is set)
//   plus hub → chinedu, the builder's own node (when FIBER_BUILDER_RPC_URL is set)
//
// Usage: node scripts/fiber/open-channels.mjs [CKB per corridor channel, default 1000] [CKB for the builder's channel]
// The nodes must already be running and funded with testnet CKB.

import { createHash } from "node:crypto";
import { builderNode, hex, isReady, nodes, rpc, sleep } from "./rpc.mjs";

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
const builderCkb = Number(process.argv[3] || fundingCkb);
const list = nodes();
const builder = builderNode();

for (const node of [...list, ...(builder ? [builder] : [])]) {
  node.info = await rpc(node.url, "node_info");
  node.pubkey = node.info.pubkey ?? node.info.node_id;
  console.log(`${node.name}: ${node.pubkey} (fnn ${node.info.version}) ${node.info.addresses?.[0] ?? ""}`);
}

// The corridor chain, then the builder's node hangs off the hub (or the sender when there is no hub).
const pairs = [];
for (let i = 0; i < list.length - 1; i++) pairs.push({ from: list[i], to: list[i + 1], ckb: fundingCkb });
if (builder) pairs.push({ from: list.length > 2 ? list[1] : list[0], to: builder, ckb: builderCkb });

const ready = async ({ from, to }) =>
  (await rpc(from.url, "list_channels", { pubkey: to.pubkey })).channels.some((c) => isReady(c.state));

// One channel at a time: a node funds a channel from its on-chain coins, and two openings at once can try to
// spend the same coin (fnn then fails with "capacity not enough"). Each waits for its funding transaction on CKB.
for (const pair of pairs) {
  const { from, to, ckb } = pair;
  if (await ready(pair)) {
    console.log(`${from.name} → ${to.name}: channel already ready`);
    continue;
  }
  const pending = (await rpc(from.url, "list_channels", { pubkey: to.pubkey })).channels;
  if (pending.length) {
    console.log(`${from.name} → ${to.name}: a channel is already opening; waiting for it`);
  } else {
    console.log(`${from.name} → ${to.name}: connecting and opening a ${ckb} CKB channel`);
    await rpc(from.url, "connect_peer", { address: to.info.addresses?.[0] ?? localAddress(to) });
    await sleep(2000);
    await rpc(from.url, "open_channel", { pubkey: to.pubkey, funding_amount: hex(BigInt(ckb) * 100_000_000n), public: true });
  }
  for (let waited = 0; ; waited += 10) {
    if (await ready(pair)) {
      console.log(`${from.name} → ${to.name}: channel ready (${waited}s)`);
      break;
    }
    if (waited > 900) throw new Error(`${from.name} → ${to.name} was not ready after 15 minutes; check the node logs`);
    if (waited > 30 && !(await rpc(from.url, "list_channels", { pubkey: to.pubkey })).channels.length) {
      throw new Error(`${from.name} → ${to.name}: the opening failed; see the node log (often not enough on-chain CKB)`);
    }
    await sleep(10_000);
  }
}

console.log("\nAll channels are ready. Run: node scripts/fiber/smoke-test.mjs");
