// Protected payments: a job split into stages, each stage locked with its own
// hold invoice, released on approval or refunded when its window runs out.
//
// Functions here do not take the store lock themselves; callers do.

import fs from "fs";
import path from "path";
import { dataDir, getDb, newId, saveDb } from "./db";
import { withAction } from "./gateway";
import { getEurNgn, getMode } from "./money";
import { addReceipt, lockHold, refundHold, releaseHold } from "./payments";
import type { Milestone, Project } from "./types";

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
}): Project {
  if (!input.stages.length || input.stages.length > 6) throw new Error("A job needs between 1 and 6 stages");
  if (!WINDOW_OPTIONS.some((w) => w.sec === input.windowSec)) throw new Error("Unsupported protection window");
  const rate = getEurNgn();
  const project: Project = {
    id: newId("job"),
    vendorToken: crypto.randomUUID().replace(/-/g, ""),
    title: input.title.trim().slice(0, 80) || "Untitled job",
    vendor: input.vendor.trim().slice(0, 80) || "Vendor",
    windowSec: input.windowSec,
    createdAt: new Date().toISOString(),
    milestones: input.stages.map((s) => {
      if (!(s.amountEur >= 1 && s.amountEur <= 500)) throw new Error("Each stage must be between €1 and €500");
      return {
        id: newId("st"),
        title: s.title.trim().slice(0, 60) || "Stage",
        amountEur: s.amountEur,
        amountNgn: Math.round(s.amountEur * rate),
        status: "PLANNED",
      };
    }),
  };
  getDb().projects.unshift(project);
  saveDb();
  return project;
}

export async function lockMilestone(projectId: string, milestoneId: string): Promise<void> {
  const { project, milestone, index } = find(projectId, milestoneId);
  if (milestone.status !== "PLANNED" && milestone.status !== "REFUNDED") {
    throw new Error("This stage is already locked or paid");
  }
  // One stage at a time keeps the money at risk small and each lock short.
  if (project.milestones.slice(0, index).some((m) => m.status !== "RELEASED")) {
    throw new Error("Finish the earlier stages first");
  }
  await withAction(`Lock "${milestone.title}" · €${milestone.amountEur}`, async () => {
    const hold = await lockHold(milestone.amountEur, `Salda protected: ${project.title} / ${milestone.title}`, project.windowSec);
    milestone.status = "LOCKED";
    milestone.paymentHash = hold.paymentHash;
    milestone.lockedAt = hold.lockedAt;
    milestone.expiresAt = new Date(Date.parse(hold.lockedAt) + project.windowSec * 1000).toISOString();
    milestone.mode = getMode();
    milestone.proof = undefined;
    milestone.closedAt = undefined;
    milestone.refundReason = undefined;
  });
}

export async function releaseMilestone(projectId: string, milestoneId: string): Promise<void> {
  const { project, milestone } = find(projectId, milestoneId);
  if (milestone.status !== "LOCKED" && milestone.status !== "PROOF_SUBMITTED") {
    throw new Error("Only a locked stage can be released");
  }
  await withAction(`Release "${milestone.title}" · €${milestone.amountEur}`, async () => {
    const startedAt = milestone.lockedAt!;
    const released = await releaseHold(milestone.paymentHash!);
    const receipt = addReceipt({
      kind: "milestone",
      title: `${project.title} — ${milestone.title}`,
      counterparty: project.vendor,
      amountEur: milestone.amountEur,
      paymentHash: milestone.paymentHash!,
      preimage: released.preimage,
      feeUnits: released.feeUnits,
      latencyMs: released.latencyMs,
      startedAt,
      projectId: project.id,
    });
    milestone.status = "RELEASED";
    milestone.closedAt = receipt.settledAt;
    milestone.receiptId = receipt.id;
    milestone.latencyMs = receipt.latencyMs;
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
  const title = reason === "expired" ? "Auto-refund (window ended)" : "Cancel and refund";
  await withAction(`${title} · "${milestone.title}"`, async () => {
    await refundHold(milestone.paymentHash!);
    milestone.status = "REFUNDED";
    milestone.refundReason = reason;
    milestone.closedAt = new Date().toISOString();
  });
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
      if (open && m.expiresAt && Date.parse(m.expiresAt) <= now) {
        await refundMilestone(project.id, m.id, "expired").catch(() => undefined);
      }
    }
  }
}
