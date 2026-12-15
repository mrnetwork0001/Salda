"use client";

// Release keys for protected payments, kept on the sender's own device.
//
// When the sender sets a stage aside, this browser makes a random 32-byte
// release key (the hold invoice's preimage) and sends Salda only its SHA-256
// hash. The key itself stays in localStorage until the sender approves, so
// Salda's server cannot release the money on its own. Refunds need no key.

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "salda.releaseKeys";
const CHANGE_EVENT = "salda:release-keys";

export interface ReleaseKey {
  /** 0x-prefixed 32-byte hex. The secret that pays the stage. */
  preimage: string;
  /** 0x-prefixed SHA-256 of the raw preimage bytes: what Salda and the nodes see. */
  paymentHash: string;
  createdAt: string;
}

/** Map of milestone id to the release key made for its current lock. */
export type ReleaseKeyMap = Record<string, ReleaseKey>;

function toHex(bytes: Uint8Array): string {
  let out = "0x";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

// Plain SHA-256 for pages served over plain http on a local network address,
// where browsers hide crypto.subtle. Same output as the Web Crypto digest.
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
]);

function sha256Fallback(data: Uint8Array): Uint8Array {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = data.length * 8;
  const padded = new Uint8Array(Math.ceil((data.length + 9) / 64) * 64);
  padded.set(data);
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
  view.setUint32(padded.length - 4, bitLen >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] += a;
    h[1] += b;
    h[2] += c;
    h[3] += d;
    h[4] += e;
    h[5] += f;
    h[6] += g;
    h[7] += hh;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, h[i]);
  return out;
}

/** SHA-256 of raw bytes, 0x-prefixed hex. Matches fnn's sha256 payment hash. */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = typeof crypto !== "undefined" ? crypto.subtle : undefined;
  if (subtle) {
    const digest = await subtle.digest("SHA-256", bytes as BufferSource);
    return toHex(new Uint8Array(digest));
  }
  return toHex(sha256Fallback(bytes));
}

/** Payment hash of a 0x-prefixed hex preimage. */
export function hashOfPreimage(preimage: string): Promise<string> {
  return sha256Hex(fromHex(preimage));
}

/** Make a fresh random release key and its payment hash. */
export async function createReleaseKey(): Promise<ReleaseKey> {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return { preimage: toHex(bytes), paymentHash: await sha256Hex(bytes), createdAt: new Date().toISOString() };
}

export function readReleaseKeys(): ReleaseKeyMap {
  if (typeof window === "undefined") return {};
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    const out: ReleaseKeyMap = {};
    for (const [id, v] of Object.entries(parsed as Record<string, Partial<ReleaseKey>>)) {
      if (v && typeof v.preimage === "string" && typeof v.paymentHash === "string") {
        out[id] = { preimage: v.preimage, paymentHash: v.paymentHash, createdAt: v.createdAt ?? "" };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeReleaseKeys(map: ReleaseKeyMap) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage full or disabled: the caller sees the key missing and is offered a refund.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function saveReleaseKey(milestoneId: string, key: ReleaseKey) {
  writeReleaseKeys({ ...readReleaseKeys(), [milestoneId]: key });
}

export function forgetReleaseKey(milestoneId: string) {
  const map = readReleaseKeys();
  if (!(milestoneId in map)) return;
  delete map[milestoneId];
  writeReleaseKeys(map);
}

/**
 * The key this device holds for a stage's current lock, or null. A key made
 * for an earlier lock of the same stage (before a refund) does not count.
 */
export function releaseKeyFor(
  map: ReleaseKeyMap,
  milestoneId: string,
  paymentHash: string | undefined
): ReleaseKey | null {
  const key = map[milestoneId];
  if (!key || !paymentHash) return null;
  return key.paymentHash.toLowerCase() === paymentHash.toLowerCase() ? key : null;
}

/** Live view of the keys on this device. `ready` is false until localStorage has been read. */
export function useReleaseKeys(): { keys: ReleaseKeyMap; ready: boolean; refresh: () => void } {
  const [keys, setKeys] = useState<ReleaseKeyMap>({});
  const [ready, setReady] = useState(false);
  const refresh = useCallback(() => setKeys(readReleaseKeys()), []);
  useEffect(() => {
    refresh();
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === STORAGE_KEY) refresh();
    };
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [refresh]);
  return { keys, ready, refresh };
}

// ---------- Trusted checker links ----------
//
// The checker's link carries the stage's release key in its fragment (after #).
// Browsers never send the fragment to the server, so opening the link does not
// reveal the key to Salda; the checker's page sends it only when they approve.

/** The no-login link for a trusted checker, with the release key in the fragment. */
export function checkerLink(origin: string, checkerToken: string, milestoneId: string, preimage: string): string {
  return `${origin}/c/${checkerToken}?m=${encodeURIComponent(milestoneId)}#k=${preimage}`;
}

/** The release key in the current page's fragment, if any, lowercased. Not validated. */
export function releaseKeyFromFragment(): string | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("k");
  return raw ? raw.trim().toLowerCase() : null;
}

/** True for a well-formed release key: 0x and 64 hex characters. */
export function isReleaseKey(value: string): boolean {
  return /^0x[0-9a-f]{64}$/.test(value);
}
