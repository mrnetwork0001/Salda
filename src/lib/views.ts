// What each audience is allowed to see. Secrets (unreleased preimages) live in
// db.secrets and are never part of any view.

import { getDb } from "./db";
import { channelStateName, fundingTxHash } from "./fiber-rpc";
import type { NodeInfoResult } from "./fiber-rpc";
import { assetChannels, hasHub, readBalance, rpc } from "./gateway";
import { fromHex, getAsset, getEurNgn, getMode, round2, unitsToEur } from "./money";
import type { ChannelView, NodeKey, NodeView, Receipt, SenderView, VendorView } from "./types";

const NODE_META: Record<NodeKey, { label: string; role: string }> = {
  milan: { label: "Milan", role: "Sender node" },
  hub: { label: "Salda hub", role: "Routing node" },
  lagos: { label: "Lagos", role: "Recipient node" },
};

function explorerUrl(txHash: string): string {
  const base = (process.env.SALDA_EXPLORER_URL || "https://testnet.explorer.nervos.org").replace(/\/$/, "");
  return `${base}/transaction/${txHash}`;
}

interface Topology {
  at: number;
  nodes: NodeView[];
  channels: ChannelView[];
}
const g = globalThis as unknown as { __saldaTopology?: Topology };

async function topology(): Promise<Topology> {
  const cached = g.__saldaTopology;
  if (cached && Date.now() - cached.at < 8000) return cached;

  const keys: NodeKey[] = hasHub() ? ["milan", "hub", "lagos"] : ["milan", "lagos"];
  const nodes = await Promise.all(
    keys.map(async (key): Promise<NodeView> => {
      try {
        const info = await rpc<NodeInfoResult>(key, "node_info", {}, { silent: true });
        return { key, ...NODE_META[key], pubkey: info.pubkey ?? info.node_id, version: info.version, reachable: true };
      } catch (err) {
        return { key, ...NODE_META[key], reachable: false, error: err instanceof Error ? err.message : String(err) };
      }
    })
  );

  const asset = getAsset();
  const channels: ChannelView[] = [];
  // Channels as seen from the sender, plus the hub's onward channels.
  for (const key of keys.filter((k) => k !== "lagos")) {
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
  g.__saldaTopology = result;
  return result;
}

export async function senderView(withInspector: boolean): Promise<SenderView> {
  const db = getDb();
  const asset = getAsset();
  const { nodes, channels } = await topology();

  let balance: SenderView["balance"] = null;
  let nodeError: string | undefined;
  try {
    const snap = await readBalance({ silent: true });
    balance = {
      availableEur: round2(unitsToEur(fromHex(snap.available), asset)),
      lockedEur: round2(unitsToEur(fromHex(snap.locked), asset)),
      receiverEur: round2(unitsToEur(fromHex(snap.receiverLocal), asset)),
    };
  } catch (err) {
    nodeError = err instanceof Error ? err.message : String(err);
  }

  return {
    mode: getMode(),
    asset,
    eurNgn: getEurNgn(),
    balance,
    nodeError,
    nodes,
    channels,
    projects: db.projects,
    drips: db.drips,
    circle: db.circle,
    receipts: db.receipts.slice(0, 80),
    inspector: withInspector ? { actions: db.actions.slice(0, 40), rpcLog: db.rpcLog.slice(0, 160) } : undefined,
    now: Date.now(),
  };
}

export function vendorView(token: string): VendorView | null {
  const db = getDb();
  const project = db.projects.find((p) => p.vendorToken === token);
  if (!project) return null;
  const { vendorToken: _token, ...visible } = project;
  return {
    mode: getMode(),
    eurNgn: getEurNgn(),
    project: visible,
    receipts: db.receipts.filter((r) => r.projectId === project.id),
    now: Date.now(),
  };
}

export function findReceipt(id: string): Receipt | null {
  return getDb().receipts.find((r) => r.id === id) ?? null;
}
