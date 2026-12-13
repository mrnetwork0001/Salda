// Shared types. Safe to import from both server and client code (types only).

export type Mode = "live" | "sim";
export type NodeKey = "milan" | "hub" | "lagos";

export interface Script {
  code_hash: string;
  hash_type: string;
  args: string;
}

export interface AssetInfo {
  kind: "CKB" | "UDT";
  symbol: string;
  decimals: number;
  /** How many whole asset units equal one euro in this demo. */
  unitsPerEur: number;
  /** Plain-language explanation of where the rate comes from. */
  pegNote: string;
  udtTypeScript?: Script;
}

// ---------- Receipts ----------

export type ReceiptKind = "direct" | "drip" | "milestone" | "circle";

export interface Receipt {
  id: string;
  kind: ReceiptKind;
  title: string;
  counterparty: string;
  amountEur: number;
  amountNgn: number;
  /** Amount in the smallest asset unit, hex encoded. */
  amountUnits: string;
  feeUnits: string;
  feeEur: number;
  assetSymbol: string;
  paymentHash: string;
  /** Revealed only once the payment has settled. */
  preimage: string;
  hashAlgorithm: "sha256";
  latencyMs: number;
  mode: Mode;
  createdAt: string;
  settledAt: string;
  dripId?: string;
  projectId?: string;
  circleId?: string;
}

// ---------- Protected payments (milestone escrow) ----------

export type MilestoneStatus =
  | "PLANNED"
  | "LOCKED"
  | "PROOF_SUBMITTED"
  | "RELEASED"
  | "REFUNDED";

export interface MilestoneProof {
  note: string;
  photo?: string;
  submittedAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  amountEur: number;
  amountNgn: number;
  status: MilestoneStatus;
  paymentHash?: string;
  lockedAt?: string;
  expiresAt?: string;
  closedAt?: string;
  refundReason?: "expired" | "cancelled";
  proof?: MilestoneProof;
  receiptId?: string;
  latencyMs?: number;
  mode?: Mode;
}

export interface Project {
  id: string;
  /** Unguessable token that forms the vendor's no-login link. */
  vendorToken: string;
  title: string;
  vendor: string;
  /** How long each stage stays locked before it refunds itself. */
  windowSec: number;
  milestones: Milestone[];
  createdAt: string;
}

// ---------- Micro-drip ----------

export interface DripTick {
  day: number;
  ok: boolean;
  receiptId?: string;
  latencyMs?: number;
  error?: string;
}

export interface Drip {
  id: string;
  recipient: string;
  amountEur: number;
  days: number;
  /** Real milliseconds that stand in for one day in the accelerated demo. */
  intervalMs: number;
  status: "ACTIVE" | "DONE" | "STOPPED" | "FAILED";
  ticks: DripTick[];
  lastTickAt: number;
  createdAt: string;
}

// ---------- Savings circles (Ajo / Esusu) ----------

export interface CircleMember {
  id: string;
  name: string;
  city: string;
}

export interface CircleLock {
  memberId: string;
  paymentHash: string;
  status: "LOCKED" | "RELEASED" | "REFUNDED";
  receiptId?: string;
}

export interface CircleRoundResult {
  round: number;
  recipient: string;
  potEur: number;
  outcome: "PAID_OUT" | "REFUNDED";
  closedAt: string;
}

export interface Circle {
  id: string;
  name: string;
  contributionEur: number;
  members: CircleMember[];
  round: number;
  recipientId: string;
  status: "IDLE" | "COLLECTING" | "PAID_OUT" | "REFUNDED";
  deadlineAt?: string;
  locks: CircleLock[];
  history: CircleRoundResult[];
}

// ---------- Inspector ----------

export interface BalanceSnapshot {
  /** All hex-encoded amounts in the smallest asset unit. */
  local: string;
  locked: string;
  available: string;
  receiverLocal: string;
}

export interface RpcLogEntry {
  id: string;
  actionId?: string;
  ts: string;
  node: NodeKey;
  mode: Mode;
  method: string;
  request: unknown;
  response?: unknown;
  error?: string;
  ms: number;
  note?: string;
}

export interface ActionTrace {
  id: string;
  title: string;
  ts: string;
  mode: Mode;
  ok?: boolean;
  error?: string;
  before?: BalanceSnapshot;
  after?: BalanceSnapshot;
}

export interface ChannelView {
  channelId: string;
  from: NodeKey;
  peerPubkey: string;
  state: string;
  localEur: number;
  remoteEur: number;
  fundingTxHash?: string;
  explorerUrl?: string;
}

export interface NodeView {
  key: NodeKey;
  label: string;
  role: string;
  pubkey?: string;
  version?: string;
  reachable: boolean;
  error?: string;
}

// ---------- Views returned by the API ----------

export interface SenderView {
  mode: Mode;
  asset: AssetInfo;
  eurNgn: number;
  balance: { availableEur: number; lockedEur: number; receiverEur: number } | null;
  nodeError?: string;
  nodes: NodeView[];
  channels: ChannelView[];
  projects: Project[];
  drips: Drip[];
  circle: Circle;
  receipts: Receipt[];
  inspector?: { actions: ActionTrace[]; rpcLog: RpcLogEntry[] };
  now: number;
}

export interface VendorView {
  mode: Mode;
  eurNgn: number;
  project: Omit<Project, "vendorToken">;
  receipts: Receipt[];
  now: number;
}
