// Protected payments: a job split into stages, each stage locked with its own
// hold invoice, released on approval or refunded when its window runs out.
//
// Functions here do not take the store lock themselves; callers do.

import fs from "fs";
import path from "path";
import { dataDir, getDb, newId, saveDb } from "./db";
import type { GetInvoiceResult, PaymentResult } from "./fiber-rpc";
import { builderNode, rpc, withAction } from "./gateway";
import { checkSendAmount, fromHex, getMode, recipientPerEur, worldMoney } from "./money";
import {
  addReceipt,
  hashOfPreimage,
  lockHold,
  normalizeHex32,
  refundHold,
  releaseHold,
  SettlePending,
} from "./payments";
import { awaitOwnHold, prepareOwnHold, releaseOwnHold } from "./own-sends";
import type { Checker, CheckerReview, Milestone, Project } from "./types";
import { currentCorridor } from "./world";

export const WINDOW_OPTIONS = [
  { sec: 120, label: "2 minutes (demo)" },
  { sec: 3600, label: "1 hour" },
  { sec: 86_400, label: "24 hours" },
  { sec: 259_200, label: "3 days" },
];

function find(projectId: string, milestoneId: string): { project: Project; milestone: Milestone; index: number } {
  const project = getDb().projects.find((p) => p.id === projectId);
  if (!project) throw new Error("Job not found");
  const index = project.milestones.findIndex((m) => m.id === milestoneId);
  if (index < 0) throw new Error("Stage not found");
  return { project, milestone: project.milestones[index], index };
}

export function createProject(input: {
  title: string;
  vendor: string;
  windowSec: number;
  stages: { title: string; amountEur: number }[];
  checker?: { name?: unknown; relationship?: unknown } | null;
}, ownerHash?: string | null): Project {
  if (!input.stages.length || input.stages.length > 6) throw new Error("A job needs between 1 and 6 stages");
  if (!WINDOW_OPTIONS.some((w) => w.sec === input.windowSec)) throw new Error("Unsupported protection window");
  const rate = recipientPerEur();
  const limits = worldMoney().corridor.send;
  const project: Project = {
    id: newId("job"),
    vendorToken: crypto.randomUUID().replace(/-/g, ""),
    title: input.title.trim().slice(0, 80) || "Untitled job",
    vendor: input.vendor.trim().slice(0, 80) || "Vendor",
    windowSec: input.windowSec,
    createdAt: new Date().toISOString(),
    corridor: currentCorridor(),
    ...(ownerHash ? { ownerHash } : {}),
    milestones: input.stages.map((s) => {
      const amountEur = checkSendAmount(s.amountEur, limits.stageMin, limits.stageMax, "Each stage");
      return {
        id: newId("st"),
        title: s.title.trim().slice(0, 60) || "Stage",
        amountEur,
        amountNgn: Math.round(amountEur * rate),
        status: "PLANNED",
      };
    }),
  };
  const checker = makeChecker(input.checker);
  if (checker) project.checker = checker;
  getDb().projects.unshift(project);
  saveDb();
  return project;
}

/**
 * Only the device that created a job may set its stages aside, cancel them or
 * change its checker. Jobs made before device ownership existed are claimed by
 * the first device that acts on them.
 */
export function assertJobOwner(projectId: string, deviceHash: string | null): void {
  const project = getDb().projects.find((p) => p.id === projectId);
  if (!project) throw new Error("Job not found");
  if (!project.ownerHash) {
    if (deviceHash) project.ownerHash = deviceHash;
    return;
  }
  if (project.ownerHash !== deviceHash) {
    throw new Error("Only the phone or computer that created this job can change it. Open Salda there.");
  }
}

/**
 * Lock a stage. `paymentHash` is the SHA-256 of a release key the sender's
 * device generated and kept; Salda never receives the key itself at this point.
 */
export async function lockMilestone(projectId: string, milestoneId: string, paymentHash: unknown): Promise<void> {
  const { project, milestone, index } = find(projectId, milestoneId);
  if (milestone.status !== "PLANNED" && milestone.status !== "REFUNDED") {
    throw new Error("This stage is already locked or paid");
  }
  // One stage at a time keeps the money at risk small and each lock short.
  if (project.milestones.slice(0, index).some((m) => m.status !== "RELEASED")) {
    throw new Error("Finish the earlier stages first");
  }
  if (typeof paymentHash !== "string" || !normalizeHex32(paymentHash)) {
    throw new Error("Setting money aside needs a release key made on your device. Reload the page and try again.");
  }
  const receiver = builderNode();
  await withAction(`Lock "${milestone.title}" · ${worldMoney().s(milestone.amountEur)}`, async () => {
    const hold = await lockHold(
      milestone.amountEur,
      `Salda protected: ${project.title} / ${milestone.title}`,
      project.windowSec,
      paymentHash,
      { receiver }
    );
    milestone.status = "LOCKED";
    milestone.receiverNode = receiver;
    milestone.paymentHash = hold.paymentHash;
    milestone.keyHolder = "sender";
    milestone.ownWallet = undefined;
    milestone.ownPending = undefined;
    milestone.lockedAt = hold.lockedAt;
    milestone.expiresAt = new Date(Date.parse(hold.lockedAt) + project.windowSec * 1000).toISOString();
    milestone.mode = getMode();
    milestone.proof = undefined;
    milestone.closedAt = undefined;
    milestone.refundReason = undefined;
    milestone.review = undefined;
  });
}

/** The checks every set-aside makes before any node is asked for anything. */
function assertCanLock(project: Project, milestone: Milestone, index: number): void {
  if (milestone.status !== "PLANNED" && milestone.status !== "REFUNDED") {
    throw new Error("This stage is already locked or paid");
  }
  if (project.milestones.slice(0, index).some((m) => m.status !== "RELEASED")) {
    throw new Error("Finish the earlier stages first");
  }
}

/**
 * Set a stage aside from the sender's own wallet, step 1: the hold invoice on
 * the builder's node, for the release key's hash from the sender's device. The
 * browser pays it from its own channel, then calls confirmOwnLock.
 */
export async function prepareOwnLock(
  projectId: string,
  milestoneId: string,
  paymentHash: unknown
): Promise<{ invoice: string; amountUnits: string; maxFeeUnits: string }> {
  const { project, milestone, index } = find(projectId, milestoneId);
  assertCanLock(project, milestone, index);
  const receiver = builderNode();
  return withAction(`Lock "${milestone.title}" · ${worldMoney().s(milestone.amountEur)} · from your own wallet`, async () => {
    // A lock started earlier and never paid: its invoice is cancelled before a new one.
    if (milestone.ownPending) {
      await rpc(receiver, "cancel_invoice", { payment_hash: milestone.ownPending.paymentHash }).catch(() => undefined);
    }
    const hold = await prepareOwnHold(
      milestone.amountEur,
      `Salda protected: ${project.title} / ${milestone.title}`,
      project.windowSec,
      paymentHash,
      receiver
    );
    milestone.ownPending = { paymentHash: hold.paymentHash, at: new Date().toISOString() };
    milestone.receiverNode = receiver;
    return { invoice: hold.invoice, amountUnits: hold.amountUnits, maxFeeUnits: hold.maxFeeUnits };
  });
}

/** Step 2: once the builder's node holds the own wallet's payment, the stage is locked. */
export async function confirmOwnLock(projectId: string, milestoneId: string): Promise<void> {
  const { project, milestone, index } = find(projectId, milestoneId);
  assertCanLock(project, milestone, index);
  const pending = milestone.ownPending;
  if (!pending) throw new Error("This stage is not being set aside from your wallet.");
  const receiver = milestone.receiverNode ?? builderNode();
  await withAction(`Locked "${milestone.title}" · from your own wallet`, async () => {
    try {
      await awaitOwnHold(receiver, pending.paymentHash);
    } finally {
      milestone.ownPending = undefined;
    }
    const lockedAt = new Date().toISOString();
    milestone.status = "LOCKED";
    milestone.ownWallet = true;
    milestone.receiverNode = receiver;
    milestone.paymentHash = pending.paymentHash;
    milestone.keyHolder = "sender";
    milestone.lockedAt = lockedAt;
    milestone.expiresAt = new Date(Date.parse(lockedAt) + project.windowSec * 1000).toISOString();
    milestone.mode = getMode();
    milestone.proof = undefined;
    milestone.closedAt = undefined;
    milestone.refundReason = undefined;
    milestone.review = undefined;
  });
}

/**
 * Pay a locked stage. For stages whose key is on the sender's device, the key
 * must come with the request and is checked against the stage's payment hash
 * before any node is asked to settle. Stages locked before sender-held keys
 * existed fall back to the key Salda stored for them.
 */
export async function releaseMilestone(
  projectId: string,
  milestoneId: string,
  preimage?: unknown,
  approvedBy?: string
): Promise<void> {
  const { project, milestone } = find(projectId, milestoneId);
  if (milestone.status !== "LOCKED" && milestone.status !== "PROOF_SUBMITTED") {
    throw new Error("Only a locked stage can be released");
  }
  const provided = typeof preimage === "string" && preimage ? preimage : undefined;
  if (milestone.keyHolder === "sender") {
    if (!provided) {
      throw new Error("The release key for this stage is on the device that set it aside, so it cannot be paid from here");
    }
    const key = normalizeHex32(provided);
    if (!key || hashOfPreimage(key) !== milestone.paymentHash) {
      throw new Error("This release key does not match this stage, so nothing was paid");
    }
  }
  if (milestone.settlingSince) throw new Error("This stage was released and is still confirming");
  const by = approvedBy ? ` · approved by ${approvedBy}` : "";
  await withAction(`Release "${milestone.title}" · ${worldMoney().s(milestone.amountEur)}${by}`, async () => {
    let released: Awaited<ReturnType<typeof releaseHold>>;
    try {
      released = milestone.ownWallet
        ? await releaseOwnHold(milestone.paymentHash!, provided ?? "", milestone.receiverNode ?? "lagos")
        : await releaseHold(milestone.paymentHash!, provided, milestone.receiverNode ?? "lagos");
    } catch (err) {
      if (err instanceof SettlePending) {
        // The node took the key; only the confirmation is late. Never refund
        // this stage now: the sweeper finishes it once the payment shows up.
        milestone.settlingSince = new Date().toISOString();
        milestone.settlingBy = approvedBy;
        getDb().secrets[milestone.paymentHash!] = err.preimage;
      }
      throw err;
    }
    recordRelease(project, milestone, released, approvedBy);
  });
}

/** Write the receipt and close a stage whose payment has completed. */
function recordRelease(
  project: Project,
  milestone: Milestone,
  released: { preimage: string; feeUnits: bigint; latencyMs: number },
  approvedBy?: string
): void {
  const by = approvedBy ? ` · approved by ${approvedBy}` : "";
  const receipt = addReceipt({
    kind: "milestone",
    title: `${project.title} — ${milestone.title}${by}`,
    counterparty: project.vendor,
    amountEur: milestone.amountEur,
    paymentHash: milestone.paymentHash!,
    preimage: released.preimage,
    feeUnits: released.feeUnits,
    latencyMs: released.latencyMs,
    startedAt: milestone.lockedAt!,
    projectId: project.id,
    ownWallet: milestone.ownWallet,
  });
  if (approvedBy) {
    receipt.approvedBy = approvedBy;
    milestone.review = {
      ...currentReview(milestone),
      paymentHash: milestone.paymentHash!,
      verdict: "approved",
      note: undefined,
      verdictAt: receipt.settledAt,
      by: approvedBy,
    };
  }
  milestone.status = "RELEASED";
  milestone.closedAt = receipt.settledAt;
  milestone.receiptId = receipt.id;
  milestone.latencyMs = receipt.latencyMs;
  milestone.settlingSince = undefined;
  milestone.settlingBy = undefined;
  delete getDb().secrets[milestone.paymentHash!];
}

/**
 * Finish a stage whose release was accepted by the receiving node but whose
 * payment had not confirmed in time (live nodes only). Checked quietly by the
 * sweeper; logged once the outcome is known.
 */
async function finishSettling(project: Project, milestone: Milestone): Promise<void> {
  const hash = milestone.paymentHash!;
  if (milestone.ownWallet) {
    // The sender's own wallet paid, so the builder's node is where the outcome shows.
    const receiver = milestone.receiverNode ?? "lagos";
    const invoice = await rpc<GetInvoiceResult>(receiver, "get_invoice", { payment_hash: hash }, { silent: true }).catch(() => null);
    if (invoice?.status !== "Paid") return;
    await withAction(`Release confirmed · "${milestone.title}" · ${worldMoney().s(milestone.amountEur)}`, async () => {
      const latencyMs = Date.now() - Date.parse(milestone.settlingSince ?? milestone.lockedAt!);
      recordRelease(project, milestone, { preimage: getDb().secrets[hash] || "", feeUnits: 0n, latencyMs }, milestone.settlingBy);
    });
    return;
  }
  const payment = await rpc<PaymentResult>("milan", "get_payment", { payment_hash: hash }, { silent: true }).catch(
    () => null
  );
  if (!payment || (payment.status !== "Success" && payment.status !== "Failed")) return;
  if (payment.status === "Failed") {
    // Should not happen once the receiver settled; leave it locked so the sender can act.
    milestone.settlingSince = undefined;
    milestone.settlingBy = undefined;
    saveDb();
    return;
  }
  await withAction(`Release confirmed · "${milestone.title}" · ${worldMoney().s(milestone.amountEur)}`, async () => {
    const preimage = payment.payment_preimage || getDb().secrets[hash] || "";
    const latencyMs = Date.now() - Date.parse(milestone.settlingSince ?? milestone.lockedAt!);
    recordRelease(project, milestone, { preimage, feeUnits: fromHex(payment.fee), latencyMs }, milestone.settlingBy);
  });
}

export async function refundMilestone(
  projectId: string,
  milestoneId: string,
  reason: "expired" | "cancelled"
): Promise<void> {
  const { milestone } = find(projectId, milestoneId);
  if (milestone.status !== "LOCKED" && milestone.status !== "PROOF_SUBMITTED") {
    throw new Error("Only a locked stage can be refunded");
  }
  if (milestone.settlingSince) throw new Error("This stage was already released to the builder and is confirming");
  const title = reason === "expired" ? "Auto-refund (window ended)" : "Cancel and refund";
  await withAction(`${title} · "${milestone.title}"`, async () => {
    await refundHold(milestone.paymentHash!, milestone.receiverNode ?? "lagos");
    milestone.status = "REFUNDED";
    milestone.refundReason = reason;
    milestone.closedAt = new Date().toISOString();
  });
}

// ---------- Trusted checker ----------
//
// Someone at home the sender trusts (say, a sister in Lagos or Surabaya) gets a no-login link
// /c/<checker token>?m=<stage>#k=<release key>. The key is in the fragment, so it
// never reaches Salda when the page loads; the checker's browser sends it only
// when they approve, and it is checked against the stage's hash before settling.
// Salda still cannot release a stage on its own.

function makeChecker(input: { name?: unknown; relationship?: unknown } | null | undefined): Checker | undefined {
  if (!input) return undefined;
  const name = typeof input.name === "string" ? input.name.trim().slice(0, 40) : "";
  if (!name) return undefined;
  const relationship =
    typeof input.relationship === "string" && input.relationship.trim()
      ? input.relationship.trim().slice(0, 40)
      : undefined;
  return {
    name,
    relationship,
    token: crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8),
    addedAt: new Date().toISOString(),
  };
}

/** The review for the stage's current lock, or a fresh one. */
function currentReview(m: Milestone): CheckerReview {
  return m.review && m.review.paymentHash === m.paymentHash ? m.review : { paymentHash: m.paymentHash! };
}

/** Add or replace the job's checker. Replacing makes a new link, so the old one stops working. */
export function setChecker(projectId: string, input: { name?: unknown; relationship?: unknown }): Checker {
  const project = getDb().projects.find((p) => p.id === projectId);
  if (!project) throw new Error("Job not found");
  const checker = makeChecker(input);
  if (!checker) throw new Error("Give the name of the person who will check the work");
  project.checker = checker;
  saveDb();
  return checker;
}

/** Remove the checker. Their link stops working at once. */
export function removeChecker(projectId: string): void {
  const project = getDb().projects.find((p) => p.id === projectId);
  if (!project) throw new Error("Job not found");
  project.checker = undefined;
  saveDb();
}

function openStage(m: Milestone): boolean {
  return m.status === "LOCKED" || m.status === "PROOF_SUBMITTED";
}

/** The sender shared the checker link for a stage. Records only that it happened. */
export function markCheckerAsked(projectId: string, milestoneId: string): void {
  const { project, milestone } = find(projectId, milestoneId);
  if (!project.checker) throw new Error("Add someone to check the work first");
  if (!openStage(milestone)) throw new Error("Only a stage that is set aside can be checked");
  const review = currentReview(milestone);
  milestone.review = { ...review, askedAt: review.askedAt ?? new Date().toISOString() };
  saveDb();
}

function findForChecker(token: string, milestoneId: string): { project: Project; milestone: Milestone } {
  const project = token ? getDb().projects.find((p) => p.checker?.token === token) : undefined;
  if (!project?.checker) throw new Error("This link is no longer valid");
  const milestone = project.milestones.find((m) => m.id === milestoneId);
  if (!milestone) throw new Error("Stage not found");
  return { project, milestone };
}

/** The checker opened the link for a stage. */
export function markCheckerOpened(token: string, milestoneId: string): void {
  const { milestone } = findForChecker(token, milestoneId);
  if (!openStage(milestone)) return;
  const review = currentReview(milestone);
  if (review.openedAt) return;
  milestone.review = { ...review, openedAt: new Date().toISOString() };
  saveDb();
}

/**
 * The checker says the work is done. The release key they send (read from the
 * link's fragment) must hash to the stage's lock, exactly as when the sender
 * approves; then the same release path pays the vendor.
 */
export async function checkerApprove(token: string, milestoneId: string, preimage: unknown): Promise<void> {
  const { project, milestone } = findForChecker(token, milestoneId);
  if (!openStage(milestone)) throw new Error("This stage is not waiting for approval any more");
  const key = typeof preimage === "string" ? normalizeHex32(preimage) : null;
  if (!key) {
    throw new Error("This link is missing its release key. Ask for the full link to be sent again.");
  }
  if (hashOfPreimage(key) !== milestone.paymentHash) {
    throw new Error("This link's release key does not fit this stage, so nothing was paid");
  }
  await releaseMilestone(project.id, milestone.id, key, project.checker!.name);
}

/** The checker says the work is not finished. Nothing is paid or returned. */
export function checkerNotYet(token: string, milestoneId: string, note: unknown): void {
  const { project, milestone } = findForChecker(token, milestoneId);
  if (!openStage(milestone)) throw new Error("This stage is not waiting for approval any more");
  const text = typeof note === "string" ? note.trim().slice(0, 280) : "";
  milestone.review = {
    ...currentReview(milestone),
    verdict: "not_yet",
    note: text || "The work is not finished yet",
    verdictAt: new Date().toISOString(),
    by: project.checker!.name,
  };
  saveDb();
}

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export function submitProof(vendorToken: string, milestoneId: string, note: string, photoDataUrl?: string): void {
  const project = getDb().projects.find((p) => p.vendorToken === vendorToken);
  const milestone = project?.milestones.find((m) => m.id === milestoneId);
  if (!project || !milestone) throw new Error("Stage not found");
  if (milestone.status !== "LOCKED" && milestone.status !== "PROOF_SUBMITTED") {
    throw new Error("Proof can only be sent while the stage is locked");
  }

  let photo: string | undefined = milestone.proof?.photo;
  if (photoDataUrl) {
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(photoDataUrl);
    if (!match) throw new Error("The photo must be a JPEG, PNG or WebP image");
    const bytes = Buffer.from(match[2], "base64");
    if (bytes.length > 2_000_000) throw new Error("The photo is too large (2 MB maximum)");
    photo = `${milestone.id}-${Date.now().toString(36)}.${IMAGE_TYPES[match[1]]}`;
    const dir = path.join(dataDir(), "proofs");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, photo), bytes);
  }

  milestone.status = "PROOF_SUBMITTED";
  milestone.proof = {
    note: note.trim().slice(0, 280) || "Work completed",
    photo,
    submittedAt: new Date().toISOString(),
  };
  saveDb();
}

/** Refund every locked stage whose window has ended without approval. */
export async function sweepExpiredMilestones(): Promise<void> {
  const now = Date.now();
  for (const project of getDb().projects) {
    for (const m of project.milestones) {
      const open = m.status === "LOCKED" || m.status === "PROOF_SUBMITTED";
      if (open && m.settlingSince) {
        await finishSettling(project, m).catch(() => undefined);
        continue;
      }
      if (open && m.expiresAt && Date.parse(m.expiresAt) <= now) {
        await refundMilestone(project.id, m.id, "expired").catch(() => undefined);
      }
    }
  }
}
