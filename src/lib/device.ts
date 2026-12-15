// Which device is talking to the sender API.
//
// Salda's demo has no sign-in, so judges can open a hosted link and use it.
// Protected jobs still need an owner: the browser that creates a job keeps a
// random device secret (src/components/device-key.ts) and sends it with every
// sender request. The server stores only a hash of it on the job, and only that
// device may set a stage aside, cancel it, change the checker or see the
// builder's and checker's link tokens.

import { createHash } from "crypto";

export const DEVICE_HEADER = "x-salda-device";

/** The hash of the caller's device secret, or null when there is none or it is malformed. */
export function deviceHashOf(req: Request): string | null {
  const secret = req.headers.get(DEVICE_HEADER)?.trim().toLowerCase();
  if (!secret || !/^[0-9a-f]{64}$/.test(secret)) return null;
  return createHash("sha256").update(`salda-device:${secret}`).digest("hex");
}
