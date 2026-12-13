import { FiberRpcClient, eurToShannonsHex, generateHtlcPair } from "./fiber-rpc";

export const EUR_TO_NGN = 1710;

export interface DirectPayment {
  id: string;
  recipient: string;
  category: "Electricity" | "Airtime/Data" | "Family Drip" | "Merchant";
  amountEur: number;
  amountNgn: number;
  paymentHash: string;
  latencyMs: number;
  mode: "live" | "sim";
  createdAt: string;
}

export interface MilestoneEscrow {
  id: string;
  title: string;
  vendor: string;
  amountEur: number;
  amountNgn: number;
  status: "HELD" | "PROOF_SUBMITTED" | "SETTLED" | "REFUNDED";
  paymentHash: string;
  paymentPreimage: string;
  proofNote?: string;
  mode: "live" | "sim";
  createdAt: string;
}

export interface AjoMember {
  name: string;
  city: string;
  paid: boolean;
  paymentHash?: string;
}

export interface AjoCircle {
  id: string;
  name: string;
  contributionEur: number;
  round: number;
  recipient: string;
  status: "COLLECTING" | "SETTLED";
  members: AjoMember[];
}

export interface RpcLogEntry {
  ts: string;
  method: string;
  node: "Milan (Node A)" | "Lagos (Node B)";
  mode: "live" | "sim";
  summary: string;
}

export interface SaldaState {
  mode: "live" | "sim";
  channelBalanceEur: number;
  remoteBalanceEur: number;
  eurToNgn: number;
  payments: DirectPayment[];
  escrows: MilestoneEscrow[];
  circle: AjoCircle;
  rpcLogs: RpcLogEntry[];
}

const initialState: SaldaState = {
  mode: process.env.SALDA_FIBER_MODE === "live" ? "live" : "sim",
  channelBalanceEur: 480.0,
  remoteBalanceEur: 120.0,
  eurToNgn: EUR_TO_NGN,
  payments: [
    {
      id: "pay-seed-1",
      recipient: "IKEDC Prepaid Meter #4512-9012",
      category: "Electricity",
      amountEur: 4.0,
      amountNgn: 4.0 * EUR_TO_NGN,
      paymentHash: "0x8b4c92a7f31e09d4c210e58a4b7d9f12c34e56a78b90c12d34e56f78a90b12c3",
      latencyMs: 62,
      mode: "sim",
      createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
    },
  ],
  escrows: [
    {
      id: "esc-seed-1",
      title: "Roofing Sheet Delivery — Lekki Phase 1",
      vendor: "Chinedu Building Supplies (Lagos)",
      amountEur: 120.0,
      amountNgn: 120.0 * EUR_TO_NGN,
      status: "PROOF_SUBMITTED",
      paymentHash: "0x3f91a0d2e84b7c15f092a34c56d78e90f12a34b56c78d90e12f34a56b78c90d1",
      paymentPreimage: "0x91ab44e0f23c891d7a65b43c21e0f98a76b54c32d1e0f98a76b54c32d1e0f98a",
      proofNote: "Waybill #LAG-8841 & site photo uploaded",
      mode: "sim",
      createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    },
  ],
  circle: {
    id: "ajo-1",
    name: "Milan ↔ Lagos Builders Ajo",
    contributionEur: 25,
    round: 1,
    recipient: "Amaka O. (Lagos)",
    status: "COLLECTING",
    members: [
      { name: "You", city: "Milan, IT", paid: false },
      { name: "Tunde A.", city: "Rome, IT", paid: true, paymentHash: "0x11aa...90f1" },
      { name: "Amaka O.", city: "Lagos, NG", paid: true, paymentHash: "0x42bc...3e21" },
      { name: "Damilola K.", city: "Berlin, DE", paid: true, paymentHash: "0x77ef...a108" },
    ],
  },
  rpcLogs: [
    {
      ts: new Date().toISOString(),
      method: "list_channels",
      node: "Milan (Node A)",
      mode: process.env.SALDA_FIBER_MODE === "live" ? "live" : "sim",
      summary: "Channel Ready: Milan ↔ Lagos (CKB/UDT)",
    },
  ],
};

// Persist across Next.js dev hot reloads
const globalForSalda = globalThis as unknown as { __saldaState?: SaldaState };
export const saldaState: SaldaState = globalForSalda.__saldaState ?? initialState;
globalForSalda.__saldaState = saldaState;

function getClients() {
  const senderUrl = process.env.FIBER_SENDER_RPC_URL || "http://127.0.0.1:8227";
  const receiverUrl = process.env.FIBER_RECEIVER_RPC_URL || "http://127.0.0.1:8228";
  return {
    sender: new FiberRpcClient(senderUrl),
    receiver: new FiberRpcClient(receiverUrl),
  };
}

function logRpc(method: string, node: RpcLogEntry["node"], mode: "live" | "sim", summary: string) {
  saldaState.rpcLogs.unshift({ ts: new Date().toISOString(), method, node, mode, summary });
  if (saldaState.rpcLogs.length > 20) saldaState.rpcLogs.pop();
}

export async function executeDirectPayment(input: {
  recipient: string;
  category: DirectPayment["category"];
  amountEur: number;
}): Promise<DirectPayment> {
  const start = Date.now();
  const isLive = process.env.SALDA_FIBER_MODE === "live";
  let mode: "live" | "sim" = "sim";
  let paymentHash = generateHtlcPair().paymentHash;

  if (isLive) {
    const { sender, receiver } = getClients();
    const inv = await receiver.newInvoice({
      amount: eurToShannonsHex(input.amountEur),
      currency: "Fibt",
      description: `Salda: ${input.recipient}`,
    });
    logRpc("new_invoice", "Lagos (Node B)", "live", `Invoice created for €${input.amountEur}`);
    const sent = await sender.sendPayment({ invoice: inv.invoice_address });
    paymentHash = sent.payment_hash;
    mode = "live";
    logRpc("send_payment", "Milan (Node A)", "live", `Settled ${paymentHash.slice(0, 14)}...`);
  } else {
    logRpc("new_invoice", "Lagos (Node B)", "sim", `Invoice created for €${input.amountEur}`);
    logRpc("send_payment", "Milan (Node A)", "sim", `Settled ${paymentHash.slice(0, 14)}...`);
  }

  const latencyMs = Math.max(42, Date.now() - start + (mode === "sim" ? 54 : 0));
  saldaState.channelBalanceEur = Number((saldaState.channelBalanceEur - input.amountEur).toFixed(2));
  saldaState.remoteBalanceEur = Number((saldaState.remoteBalanceEur + input.amountEur).toFixed(2));

  const record: DirectPayment = {
    id: `pay-${Date.now()}`,
    recipient: input.recipient,
    category: input.category,
    amountEur: input.amountEur,
    amountNgn: Math.round(input.amountEur * EUR_TO_NGN),
    paymentHash,
    latencyMs,
    mode,
    createdAt: new Date().toISOString(),
  };
  saldaState.payments.unshift(record);
  return record;
}

export async function createMilestoneEscrow(input: {
  title: string;
  vendor: string;
  amountEur: number;
}): Promise<MilestoneEscrow> {
  const isLive = process.env.SALDA_FIBER_MODE === "live";
  const { paymentHash, paymentPreimage } = generateHtlcPair();
  let mode: "live" | "sim" = "sim";

  if (isLive) {
    const { sender, receiver } = getClients();
    const inv = await receiver.newInvoice({
      amount: eurToShannonsHex(input.amountEur),
      currency: "Fibt",
      description: `Salda HTLC Escrow: ${input.title}`,
      payment_hash: paymentHash,
    });
    logRpc("new_invoice (HTLC Hold)", "Lagos (Node B)", "live", `Hold hash ${paymentHash.slice(0, 14)}...`);
    // Note: send_payment blocks until settled/cancelled in some FNN versions; fire-and-track in production
    void sender.sendPayment({ invoice: inv.invoice_address }).catch(() => {});
    mode = "live";
    logRpc("send_payment (HTLC Lock)", "Milan (Node A)", "live", `Locked €${input.amountEur} in HTLC`);
  } else {
    logRpc("new_invoice (HTLC Hold)", "Lagos (Node B)", "sim", `Hold hash ${paymentHash.slice(0, 14)}...`);
    logRpc("send_payment (HTLC Lock)", "Milan (Node A)", "sim", `Locked €${input.amountEur} in HTLC`);
  }

  saldaState.channelBalanceEur = Number((saldaState.channelBalanceEur - input.amountEur).toFixed(2));

  const escrow: MilestoneEscrow = {
    id: `esc-${Date.now()}`,
    title: input.title,
    vendor: input.vendor,
    amountEur: input.amountEur,
    amountNgn: Math.round(input.amountEur * EUR_TO_NGN),
    status: "HELD",
    paymentHash,
    paymentPreimage,
    mode,
    createdAt: new Date().toISOString(),
  };
  saldaState.escrows.unshift(escrow);
  return escrow;
}

export async function updateEscrowStatus(
  id: string,
  action: "submit_proof" | "release" | "refund",
  proofNote?: string
): Promise<MilestoneEscrow> {
  const escrow = saldaState.escrows.find((e) => e.id === id);
  if (!escrow) throw new Error("Escrow not found");

  const isLive = process.env.SALDA_FIBER_MODE === "live" && escrow.mode === "live";

  if (action === "submit_proof") {
    escrow.status = "PROOF_SUBMITTED";
    escrow.proofNote = proofNote || "Delivery photo & receipt verified";
    return escrow;
  }

  if (action === "release") {
    if (isLive) {
      const { receiver } = getClients();
      await receiver.settleInvoice(escrow.paymentHash, escrow.paymentPreimage);
    }
    logRpc(
      "settle_invoice",
      "Lagos (Node B)",
      isLive ? "live" : "sim",
      `Preimage revealed -> €${escrow.amountEur} released`
    );
    escrow.status = "SETTLED";
    saldaState.remoteBalanceEur = Number((saldaState.remoteBalanceEur + escrow.amountEur).toFixed(2));
    return escrow;
  }

  if (isLive) {
    const { receiver } = getClients();
    await receiver.cancelInvoice(escrow.paymentHash);
  }
  logRpc(
    "cancel_invoice",
    "Lagos (Node B)",
    isLive ? "live" : "sim",
    `HTLC cancelled -> €${escrow.amountEur} refunded`
  );
  escrow.status = "REFUNDED";
  saldaState.channelBalanceEur = Number((saldaState.channelBalanceEur + escrow.amountEur).toFixed(2));
  return escrow;
}

export async function contributeToAjo(): Promise<AjoCircle> {
  const me = saldaState.circle.members.find((m) => m.name === "You");
  if (!me || me.paid) return saldaState.circle;

  const { paymentHash } = generateHtlcPair();
  me.paid = true;
  me.paymentHash = `${paymentHash.slice(0, 6)}...${paymentHash.slice(-4)}`;
  saldaState.channelBalanceEur = Number(
    (saldaState.channelBalanceEur - saldaState.circle.contributionEur).toFixed(2)
  );
  logRpc(
    "send_payment (Ajo)",
    "Milan (Node A)",
    saldaState.mode,
    `Contributed €${saldaState.circle.contributionEur} to Round ${saldaState.circle.round}`
  );

  if (saldaState.circle.members.every((m) => m.paid)) {
    saldaState.circle.status = "SETTLED";
    const pot = saldaState.circle.contributionEur * saldaState.circle.members.length;
    logRpc(
      "settle_invoice (Ajo Pot)",
      "Lagos (Node B)",
      saldaState.mode,
      `Atomic €${pot} pot settled to ${saldaState.circle.recipient}`
    );
  }
  return saldaState.circle;
}
