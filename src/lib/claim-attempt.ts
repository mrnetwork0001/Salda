// "Try to take it early": the vendor asks their own node (Lagos or Surabaya) to claim a
// held stage before the sender approves. The node is given a random 32-byte
// key, so it checks sha256(key) against the payment hash and refuses. Nothing
// moves; the hold stays in place. Every call goes through gateway.rpc, so the
// Inspector shows the attempt, the node's exact error and the unchanged balance.
//
// Functions here do not take the store lock themselves; callers do.

import { createHash, randomBytes } from "crypto";
import { getCorridor } from "./corridors";
import { getDb } from "./db";
import { FiberRpcError } from "./fiber-rpc";
import type { GetInvoiceResult } from "./fiber-rpc";
import { currentAction, rpc, withAction } from "./gateway";
import { getMode } from "./money";
import type { ClaimAttempt } from "./types";
import { currentCorridor } from "./world";

/** One try per stage every few seconds: enough for a demo, not a hammer. */
export const CLAIM_COOLDOWN_MS = 5000;

const g = globalThis as unknown as { __saldaClaimTries?: Map<string, number> };
const lastTry = (g.__saldaClaimTries ??= new Map<string, number>());

export class ClaimCooldownError extends Error {
  constructor(readonly retryInMs: number) {
    super(`Please wait ${Math.ceil(retryInMs / 1000)} s before trying again`);
  }
}

/** Carries the finished attempt out of withAction, which marks the trace as refused. */
class AttemptOutcome extends Error {
  constructor(
    message: string,
    readonly attempt: ClaimAttempt
  ) {
    super(message);
  }
}

const sha256 = (hex: string) => "0x" + createHash("sha256").update(Buffer.from(hex.slice(2), "hex")).digest("hex");

export async function attemptEarlyClaim(vendorToken: string, milestoneId: string): Promise<ClaimAttempt> {
  const project = getDb().projects.find((p) => p.vendorToken === vendorToken);
  const milestone = project?.milestones.find((m) => m.id === milestoneId);
  if (!project || !milestone) throw new Error("Stage not found");
  if ((milestone.status !== "LOCKED" && milestone.status !== "PROOF_SUBMITTED") || !milestone.paymentHash) {
    throw new Error("There is no money set aside for this stage right now");
  }

  const now = Date.now();
  const previous = lastTry.get(milestone.id);
  if (previous !== undefined && now - previous < CLAIM_COOLDOWN_MS) {
    throw new ClaimCooldownError(CLAIM_COOLDOWN_MS - (now - previous));
  }
  lastTry.set(milestone.id, now);

  const paymentHash = milestone.paymentHash;
  // The node holding the money: the builder's own node when one runs, so it is the builder's node that refuses.
  const node = milestone.receiverNode ?? "lagos";
  // A fresh random key: what anyone without the sender's key can do at best.
  const guess = "0x" + randomBytes(32).toString("hex");
  const guessHash = sha256(guess);

  try {
    await withAction(`Vendor tries to claim early · "${milestone.title}"`, async () => {
      const trace = currentAction();
      const t0 = performance.now();
      let accepted = false;
      let nodeMessage = "";
      let nodeCode: number | undefined;
      try {
        await rpc(node, "settle_invoice", { payment_hash: paymentHash, payment_preimage: guess }, {
          note: "vendor's guessed key (random, cannot fit the lock)",
          showPreimage: true,
        });
        accepted = true;
      } catch (err) {
        nodeMessage = err instanceof Error ? err.message : String(err);
        nodeCode = err instanceof FiberRpcError ? err.code : undefined;
      }
      const ms = Math.round((performance.now() - t0) * 10) / 10;

      // Read the hold back from the node to show it is still in place.
      let invoiceStatus: string | undefined;
      try {
        const invoice = await rpc<GetInvoiceResult>(node, "get_invoice", { payment_hash: paymentHash }, {
          note: accepted ? "after the guess was accepted" : "is the money still held?",
        });
        invoiceStatus = invoice.status;
      } catch {
        // Reported as unknown; the settle_invoice result above is what matters.
      }

      const attempt: ClaimAttempt = {
        outcome: accepted ? "accepted" : "refused",
        reason: /hash mismatch/i.test(nodeMessage) ? "key_mismatch" : "other",
        node,
        method: "settle_invoice",
        nodeMessage: accepted ? "The node accepted the call" : nodeMessage,
        nodeCode,
        paymentHash,
        guessHash,
        invoiceStatus,
        milestoneStatus: milestone.status,
        amountEur: milestone.amountEur,
        ms,
        mode: getMode(),
        attemptedAt: new Date().toISOString(),
        cooldownMs: CLAIM_COOLDOWN_MS,
      };

      if (accepted) {
        // A random 32-byte key matching a SHA-256 hash should never happen. If
        // the node says yes anyway, the escrow guarantee is broken: shout.
        console.error(
          `[salda] CRITICAL: node "${node}" accepted settle_invoice with a random key for ${paymentHash} (invoice now ${invoiceStatus ?? "unknown"})`
        );
        if (trace) trace.title = `Vendor tries to claim early · ACCEPTED (critical bug) · "${milestone.title}"`;
        throw new AttemptOutcome("CRITICAL: the node accepted a guessed key", attempt);
      }
      if (trace) trace.title = `Vendor tries to claim early · refused · "${milestone.title}"`;
      const who = node === "chinedu" ? `${getCorridor(currentCorridor()).people.builder.name}'s own` : `the ${getCorridor(currentCorridor()).recipient.city}`;
      throw new AttemptOutcome(`Refused by ${who} node: ${nodeMessage}`, attempt);
    });
  } catch (err) {
    if (err instanceof AttemptOutcome) return err.attempt;
    throw err;
  }
  // withAction always throws an AttemptOutcome above.
  throw new Error("The attempt did not finish");
}
