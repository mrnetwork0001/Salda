// Which guest wallet a request belongs to.
//
// A guest wallet is the browser's device (see device.ts): its id is the hash of
// the device secret the browser sends with every sender request. With
// SALDA_GUEST_WALLETS=off, everyone shares one wallet, as before guest wallets.

import { deviceHashOf } from "./device";

export function guestWalletsOn(): boolean {
  return process.env.SALDA_GUEST_WALLETS !== "off";
}

/** The caller's guest wallet, or null for the shared data. */
export function walletOf(req: Request): string | null {
  return guestWalletsOn() ? deviceHashOf(req) : null;
}
