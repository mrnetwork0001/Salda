#!/usr/bin/env node
// Salda's testnet gas station: a plain CKB testnet wallet whose key sits in a
// file outside the repo (SALDA_STATION_KEY_FILE). The app gives each new own
// wallet a starter amount from it; this script shows its balance and sends CKB
// by hand, for example to fund the LSP node.
//
// Usage:
//   node scripts/fiber/station.mjs                     address and balance
//   node scripts/fiber/station.mjs send <ckt1…> <CKB>  send CKB to an address

import { readFileSync } from "node:fs";
import { ccc } from "@ckb-ccc/core";
import { loadEnv } from "./rpc.mjs";

loadEnv();
const file = process.env.SALDA_STATION_KEY_FILE;
if (!file) throw new Error("Set SALDA_STATION_KEY_FILE in .env.local");
const key = readFileSync(file, "utf8").trim();
const client = new ccc.ClientPublicTestnet({ url: process.env.SALDA_CKB_RPC_URL || "https://testnet.ckbapp.dev/" });
const signer = new ccc.SignerCkbPrivateKey(client, key);
const address = await signer.getRecommendedAddress();
const { script } = await signer.getRecommendedAddressObj();
const balance = await client.getCellsCapacity({ script, scriptType: "lock", scriptSearchMode: "exact" });
console.log(`station ${address}`);
console.log(`balance ${ccc.fixedPointToString(balance)} CKB`);

const [cmd, to, amount] = process.argv.slice(2);
if (cmd === "send") {
  if (!to?.startsWith("ckt1") || !(Number(amount) > 0)) throw new Error("Usage: send <ckt1 address> <CKB>");
  const lock = (await ccc.Address.fromString(to, client)).script;
  const tx = ccc.Transaction.from({ outputs: [{ lock, capacity: ccc.fixedPointFrom(amount) }] });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);
  const hash = await signer.sendTransaction(tx);
  console.log(`sent ${amount} CKB to ${to}`);
  console.log(`tx ${hash}`);
}
