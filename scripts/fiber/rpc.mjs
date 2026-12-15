// Tiny JSON-RPC helper shared by the Fiber scripts. No dependencies.
import { readFileSync } from "node:fs";

/** Load KEY=value pairs from .env.local without overriding the real environment. */
export function loadEnv(file = ".env.local") {
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
    }
  } catch {
    // No env file: rely on the environment.
  }
}

export function nodes() {
  loadEnv();
  const list = [
    { name: "milan", url: process.env.FIBER_SENDER_RPC_URL || "http://127.0.0.1:8227" },
    { name: "lagos", url: process.env.FIBER_RECEIVER_RPC_URL || "http://127.0.0.1:8247" },
  ];
  if (process.env.FIBER_HUB_RPC_URL) list.splice(1, 0, { name: "hub", url: process.env.FIBER_HUB_RPC_URL });
  return list;
}

/** The builder's own node, when one is configured (FIBER_BUILDER_RPC_URL). */
export function builderNode() {
  loadEnv();
  return process.env.FIBER_BUILDER_RPC_URL ? { name: "chinedu", url: process.env.FIBER_BUILDER_RPC_URL } : null;
}

let id = 1;
export async function rpc(url, method, params = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: id++, method, params: [params] }),
  });
  const body = await res.json();
  if (body.error) throw new Error(`${method}: ${body.error.message} ${JSON.stringify(body.error.data ?? "")}`);
  return body.result;
}

export const hex = (n) => "0x" + BigInt(n).toString(16);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const isReady = (state) => JSON.stringify(state).toUpperCase().replace(/_/g, "").includes("CHANNELREADY");
