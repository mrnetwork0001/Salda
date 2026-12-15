"use client";

// A random secret that identifies this browser to Salda's sender API. The
// server keeps only its hash, on each job this device creates, so a job can be
// set aside, cancelled or changed only from the device that made it. It is not
// a release key: paying still needs the stage's own key.

const STORAGE_KEY = "salda.device";
const HEADER = "x-salda-device";

let cached: string | null = null;

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function deviceSecret(): string | null {
  if (cached) return cached;
  if (typeof window === "undefined") return null;
  try {
    let value = window.localStorage.getItem(STORAGE_KEY);
    if (!value || !/^[0-9a-f]{64}$/.test(value)) {
      value = randomHex(32);
      window.localStorage.setItem(STORAGE_KEY, value);
    }
    cached = value;
    return value;
  } catch {
    // Storage blocked (private mode on some browsers): keep one for this page load.
    cached = randomHex(32);
    return cached;
  }
}

/** Headers that identify this device to /api/salda. */
export function deviceHeaders(): Record<string, string> {
  const secret = deviceSecret();
  return secret ? { [HEADER]: secret } : {};
}
