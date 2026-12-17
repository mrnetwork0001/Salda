// What each audience is allowed to see. Secrets (unreleased preimages) live in
// db.secrets and are never part of any view. Protected-payment stages go further:
// their release key is made and kept on the sender's device, so the server has
// only the payment hash until the sender approves.

import { getDb } from "./db";
import { channelStateName, fundingTxHash } from "./fiber-rpc";
import type { NodeInfoResult } from "./fiber-rpc";
import { assetChannels, builderNode, hasHub, hasLsp, readBalance, rpc } from "./gateway";
import { getCorridor } from "./corridors";
import { currentRateInfo, fromHex, getAsset, getMode, recipientPerEur, round2, unitsToEur } from "./money";
import { providerStates } from "./deliveries";
import { requestsForSender } from "./requests";
import type {
  ChannelView,
  CheckerView,
  NodeKey,
  NodeView,
  Project,
  Receipt,
  SenderProject,
  SenderView,
  VendorView,
} from "./types";
import { ledger, walletView } from "./wallets";
import { currentCorridor, currentWallet } from "./world";

/**
 * Node labels follow the corridor: the sender node is Milan or Kuala Lumpur, the
 * recipient node Lagos or Surabaya. The RPC keys ("milan", "lagos") stay fixed.
 */
function nodeMeta(key: NodeKey): { label: string; role: string } {
  const c = getCorridor(currentCorridor());
  if (key === "milan") return { label: c.sender.city, role: "Sender node" };
  if (key === "lagos") return { label: c.recipient.city, role: "Recipient node" };
  if (key === "chinedu") return { label: `${c.people.builder.name}'s node`, role: "Builder's node, run by Salda for this demo" };
  if (key === "lsp") return { label: "Salda LSP", role: "For senders' own wallets" };
  return { label: "Salda hub", role: "Routing node" };
}

function explorerUrl(txHash: string): string {
  const base = (process.env.SALDA_EXPLORER_URL || "https://testnet.explorer.nervos.org").replace(/\/$/, "");
  return `${base}/transaction/${txHash}`;
}

interface Topology {
  at: number;
  nodes: NodeView[];
  channels: ChannelView[];
}
// Per corridor: each world has its own simulated channels and node labels.
const g = globalThis as unknown as { __saldaTopologies?: Record<string, Topology> };

async function topology(): Promise<Topology> {
  const world = currentCorridor();
  const cache = (g.__saldaTopologies ??= {});
  const cached = cache[world];
  if (cached && Date.now() - cached.at < 8000) return cached;

  const keys: NodeKey[] = hasHub() ? ["milan", "hub", "lagos"] : ["milan", "lagos"];
  if (builderNode() === "chinedu") keys.push("chinedu");
  if (hasLsp()) keys.push("lsp");
  const nodes = await Promise.all(
    keys.map(async (key): Promise<NodeView> => {
      try {
        const info = await rpc<NodeInfoResult>(key, "node_info", {}, { silent: true });
        return { key, ...nodeMeta(key), pubkey: info.pubkey ?? info.node_id, version: info.version, reachable: true };
      } catch (err) {
        return { key, ...nodeMeta(key), reachable: false, error: err instanceof Error ? err.message : String(err) };
      }
    })
  );

  const asset = getAsset();
  const channels: ChannelView[] = [];
  // Channels as seen from the sender, plus the hub's onward channels.
  // The LSP's channels are senders' own wallets; they are theirs to show, not the Inspector's.
  for (const key of keys.filter((k) => k !== "lagos" && k !== "chinedu" && k !== "lsp")) {
    if (!nodes.find((n) => n.key === key)?.reachable) continue;
    const list = await assetChannels(key, { silent: true }).catch(() => []);
    for (const c of list) {
      const peer = c.pubkey ?? c.peer_id ?? "";
      if (key === "hub" && peer === nodes.find((n) => n.key === "milan")?.pubkey) continue;
      const txHash = fundingTxHash(c.channel_outpoint);
      channels.push({
        channelId: c.channel_id,
        from: key,
        peerPubkey: peer,
        state: channelStateName(c.state),
        localEur: round2(unitsToEur(fromHex(c.local_balance), asset)),
        remoteEur: round2(unitsToEur(fromHex(c.remote_balance), asset)),
        fundingTxHash: txHash,
        explorerUrl: txHash ? explorerUrl(txHash) : undefined,
      });
    }
  }

  const result = { at: Date.now(), nodes, channels };
  cache[world] = result;
  return result;
}

/** A job for the sender's app: link tokens only for the device that created it. */
function senderProject(p: Project, deviceHash: string | null): SenderProject {
  const { vendorToken, checker, ownerHash, ...visible } = p;
  // Unowned jobs (made before device ownership) stay manageable until a device claims them.
  const managedHere = !ownerHash || (!!deviceHash && ownerHash === deviceHash);
  return {
    ...visible,
    managedHere,
    vendorToken: managedHere ? vendorToken : undefined,
    checker: checker
      ? { name: checker.name, relationship: checker.relationship, addedAt: checker.addedAt, ...(managedHere ? { token: checker.token } : {}) }
      : undefined,
  };
}

export async function senderView(withInspector: boolean, deviceHash: string | null = null): Promise<SenderView> {
  const db = getDb();
  const asset = getAsset();
  const { nodes, channels } = await topology();

  let balance: SenderView["balance"] = null;
  let nodeError: string | undefined;
  try {
    const snap = await readBalance({ silent: true });
    const channelAvailable = unitsToEur(fromHex(snap.available), asset);
    const own = currentWallet() ? ledger(db) : null;
    balance = {
      // A guest wallet can spend its own money, as far as the shared channel can carry it.
      availableEur: round2(own ? Math.min(own.availableEur, channelAvailable) : channelAvailable),
      lockedEur: round2(own ? own.lockedEur : unitsToEur(fromHex(snap.locked), asset)),
      receiverEur: round2(unitsToEur(fromHex(snap.receiverLocal), asset)),
    };
  } catch (err) {
    nodeError = err instanceof Error ? err.message : String(err);
  }

  return {
    mode: getMode(),
    corridor: currentCorridor(),
    asset,
    eurNgn: recipientPerEur(),
    rate: currentRateInfo(),
    balance,
    wallet: walletView(),
    nodeError,
    nodes,
    channels,
    projects: db.projects.map((p) => senderProject(p, deviceHash)),
    drips: db.drips,
    circle: db.circle,
    receipts: db.receipts.slice(0, 80),
    requests: requestsForSender(),
    deliveries: (db.deliveries ?? []).slice(0, 80),
    providers: providerStates(),
    inspector: withInspector ? { actions: db.actions.slice(0, 40), rpcLog: db.rpcLog.slice(0, 160) } : undefined,
    now: Date.now(),
  };
}

export function vendorView(token: string): VendorView | null {
  const db = getDb();
  const project = db.projects.find((p) => p.vendorToken === token);
  if (!project) return null;
  // Neither the vendor's own token nor the checker's link token is part of the view.
  const { vendorToken: _token, ownerHash: _owner, checker, ...visible } = project;
  return {
    mode: getMode(),
    corridor: project.corridor ?? currentCorridor(),
    eurNgn: recipientPerEur(),
    rate: currentRateInfo(),
    project: { ...visible, checker: checker ? { name: checker.name, relationship: checker.relationship, addedAt: checker.addedAt } : undefined },
    receipts: db.receipts.filter((r) => r.projectId === project.id),
    now: Date.now(),
  };
}

/**
 * What the trusted checker's no-login page may see: the job, its stages and the
 * vendor's proof. Never a preimage, the vendor token or the checker token. The
 * release key reaches the checker only through the link's fragment.
 */
export function checkerView(token: string): CheckerView | null {
  if (!token) return null;
  const project = getDb().projects.find((p) => p.checker?.token === token);
  if (!project?.checker) return null;
  const { name, relationship, addedAt } = project.checker;
  return {
    mode: getMode(),
    corridor: project.corridor ?? currentCorridor(),
    eurNgn: recipientPerEur(),
    rate: currentRateInfo(),
    checker: { name, relationship, addedAt },
    project: {
      title: project.title,
      vendor: project.vendor,
      windowSec: project.windowSec,
      milestones: project.milestones.map((m) => ({
        id: m.id,
        title: m.title,
        amountEur: m.amountEur,
        amountNgn: m.amountNgn,
        status: m.status,
        paymentHash: m.paymentHash,
        lockedAt: m.lockedAt,
        expiresAt: m.expiresAt,
        closedAt: m.closedAt,
        refundReason: m.refundReason,
        proof: m.proof,
        receiptId: m.receiptId,
        latencyMs: m.latencyMs,
        // Only the review for the current lock; one from a refunded lock no longer applies.
        review: m.review && m.review.paymentHash === m.paymentHash ? m.review : undefined,
      })),
    },
    now: Date.now(),
  };
}

export function findReceipt(id: string): Receipt | null {
  return getDb().receipts.find((r) => r.id === id) ?? null;
}
