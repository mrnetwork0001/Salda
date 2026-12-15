// Shared types. Safe to import from both server and client code (types only).
//
// Amounts: `amountEur` is Salda's internal unit in every corridor (the sender's
// currency is derived from it at the display layer). `amountNgn` is the amount
// in the RECIPIENT's currency of the item's corridor: naira for Europe → Nigeria,
// rupiah for Malaysia → Indonesia. The name predates corridors and is kept so
// older data files load unchanged.

import type { CorridorId } from "./corridors";

export type Mode = "live" | "sim";
/**
 * Salda's Fiber nodes: sender, routing hub, recipient, the builder's own node,
 * and the hosted LSP that senders with their own wallet pay through.
 */
export type NodeKey = "milan" | "hub" | "lagos" | "chinedu" | "lsp";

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

/** Where the exchange rate in a view came from. */
export interface RateInfo {
  /** True when the rate came from the live source, false for a fixed fallback. */
  live: boolean;
  /** When the provider last updated the rate (ISO), empty for the fallback. */
  asOf: string;
  provider: string;
  providerUrl: string;
}

// ---------- Deliveries: what happens after the Fiber payment ----------

/** What the money becomes at the other end: airtime, a data bundle, an electricity token, or money in a bank account. */
export type DeliveryKind = "airtime" | "data" | "electricity" | "bank";

export type DeliveryStatus = "queued" | "processing" | "delivered" | "failed" | "not_connected";

export interface Delivery {
  id: string;
  receiptId: string;
  kind: DeliveryKind;
  /** "ClubKonnect", "VTpass", "Reloadly", "Flutterwave", "Xendit". */
  provider: string;
  /** True when the provider ran in its test (sandbox) mode: nothing real was delivered. */
  testMode: boolean;
  /** Phone, meter or account number, shown masked outside the sender's app. */
  target: string;
  /** Bank code (Flutterwave) or channel code (Xendit) for bank payouts. */
  bank?: string;
  bankName?: string;
  accountName?: string;
  /** Mobile network for airtime and data, e.g. "mtn". */
  network?: string;
  /** Data bundle code and name, e.g. "1GB - 30 days". */
  plan?: string;
  planName?: string;
  amountLocal: number;
  currency: string;
  status: DeliveryStatus;
  /** The provider's own reference for the delivery. */
  reference?: string;
  /** Electricity token, when the provider returns one. */
  token?: string;
  units?: string;
  /** Plain-words detail: what was delivered, or why it failed. */
  detail?: string;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

/** Whether a delivery provider is set up for the current corridor. */
export interface ProviderState {
  provider: string | null;
  connected: boolean;
  testMode: boolean;
  /** Real top-ups: the largest one in local currency, and what is left today across all visitors. */
  realUpTo?: number;
  realLeftToday?: number;
  /** The test-mode provider used when a top-up is outside the real limits. */
  fallback?: string | null;
}

/** What the sender asks to be delivered with a payment. */
export interface DeliveryRequest {
  kind: DeliveryKind;
  target: string;
  bank?: string;
  accountName?: string;
  network?: string;
  /** Data plan code. */
  plan?: string;
  planName?: string;
  /** Data plan price in naira. */
  planPrice?: number;
}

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
  /** The corridor it was paid in. Missing on receipts made before corridors: Europe → Nigeria. */
  corridor?: CorridorId;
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
  /** Set when the payment answered a family member's payment request. */
  requestId?: string;
  /** Set when a trusted checker, not the sender, approved this protected stage. */
  approvedBy?: string;
  /** Circle contributions: true when it was the sender's own seat (charged to their wallet). */
  fromYou?: boolean;
  /**
   * Paid from the sender's own wallet: a channel whose keys live in their browser
   * (through Salda's LSP), not from Salda's channel. Not charged to the guest allowance.
   */
  ownWallet?: boolean;
  /** Only in API responses: what the payment became at the other end (airtime, token, bank transfer). */
  delivery?: Delivery;
}

// ---------- Payment requests ("Mum asks, you pay") ----------

export type PaymentRequestStatus = "OPEN" | "PAID" | "DECLINED" | "EXPIRED" | "WITHDRAWN";

export interface PaymentRequest {
  /** Unguessable id that forms the shareable link /q/<id>. */
  id: string;
  /** Lets the person who asked withdraw the request. Never part of a view. */
  manageToken: string;
  /** Who is asking, e.g. "Mum". */
  from: string;
  /** What it is for, e.g. "Electricity". */
  purpose: string;
  note?: string;
  amountNgn: number;
  /** Euro equivalent at the indicative rate when asked, rounded to the cent. This is what the invoice is for. */
  amountEur: number;
  /** Fiber invoice created on the receiving node. Safe to share: it is what a payer needs. */
  invoice: string;
  paymentHash: string;
  status: PaymentRequestStatus;
  createdAt: string;
  expiresAt: string;
  closedAt?: string;
  /** A kind word from the sender when they decline. */
  declineMessage?: string;
  receiptId?: string;
  latencyMs?: number;
  mode: Mode;
  /** The corridor it was asked in. Missing on older requests: Europe → Nigeria. */
  corridor?: CorridorId;
}

/** What anyone holding the link may see. */
export type PublicPaymentRequest = Omit<PaymentRequest, "manageToken">;

export interface RequestView {
  mode: Mode;
  corridor: CorridorId;
  /** Recipient-currency units per internal euro (naira or rupiah), indicative. */
  eurNgn: number;
  /** Where eurNgn came from: a live rate or a fixed fallback. */
  rate?: RateInfo;
  request: PublicPaymentRequest;
  receipt: Receipt | null;
  now: number;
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
  /**
   * Who holds the release key (preimage) for the current lock. "sender": made on
   * the sender's device; Salda only has the hash and cannot release on its own.
   * Missing on stages locked before this existed, whose key Salda stored.
   */
  keyHolder?: "sender" | "salda";
  /** The node the hold invoice lives on: the builder's own node when one runs, else the recipient node. */
  receiverNode?: NodeKey;
  lockedAt?: string;
  expiresAt?: string;
  closedAt?: string;
  refundReason?: "expired" | "cancelled";
  proof?: MilestoneProof;
  receiptId?: string;
  latencyMs?: number;
  mode?: Mode;
  /** What the trusted checker did about the current lock. Missing when none was asked. */
  review?: CheckerReview;
  /**
   * Set when the receiving node accepted the release key but the payment had
   * not confirmed in time. Such a stage is never refunded; the sweeper finishes it.
   */
  settlingSince?: string;
  /** Who approved a stage that is still confirming. */
  settlingBy?: string;
  /**
   * The current lock was paid from the sender's own wallet (keys in their
   * browser, through Salda's LSP), not from Salda's channel.
   */
  ownWallet?: boolean;
  /** A lock the sender's own wallet is paying right now: Salda made the hold invoice, the browser pays it. */
  ownPending?: { paymentHash: string; at: string };
}

/**
 * Someone at home the sender trusts to check the work and approve for them.
 * They get a no-login link; the stage's release key travels only in the link's
 * fragment (after #), which browsers never send to Salda's server.
 */
export interface Checker {
  name: string;
  /** e.g. "Sister" or "Cousin in Lagos". */
  relationship?: string;
  /** Unguessable token that forms the checker's no-login link /c/<token>. */
  token: string;
  addedAt: string;
}

/** A checker as anyone other than the sender may see them: no link token. */
export type PublicChecker = Omit<Checker, "token">;

export interface CheckerReview {
  /** The lock this review belongs to. A review for an earlier lock is ignored. */
  paymentHash: string;
  /** When the sender shared the link for this stage. */
  askedAt?: string;
  /** When the checker first opened it. */
  openedAt?: string;
  verdict?: "approved" | "not_yet";
  /** The checker's words when they say the work is not done yet. */
  note?: string;
  verdictAt?: string;
  /** Checker's name at the time of the verdict. */
  by?: string;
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
  /** Optional trusted checker. Missing on older jobs and jobs without one. */
  checker?: Checker;
  /** The corridor it was created in. Missing on older jobs: Europe → Nigeria. */
  corridor?: CorridorId;
  /** Hash of the creating device's secret (see lib/device.ts). Server-side only. */
  ownerHash?: string;
}

/**
 * A job as the sender's app sees it. The builder's and checker's link tokens
 * reach only the device that created the job.
 */
export type SenderProject = Omit<Project, "vendorToken" | "checker" | "ownerHash"> & {
  vendorToken?: string;
  checker?: PublicChecker & { token?: string };
  /** True when this device created the job and may set stages aside or change it. */
  managedHere: boolean;
};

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
  /** Milliseconds between payments: 86,400,000 for a real day, a few seconds in the fast demo. */
  intervalMs: number;
  status: "ACTIVE" | "DONE" | "STOPPED" | "FAILED";
  ticks: DripTick[];
  lastTickAt: number;
  createdAt: string;
}

// ---------- Savings circles (Ajo / Esusu, Arisan) ----------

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
  /** The corridor world the app is showing. */
  corridor: CorridorId;
  asset: AssetInfo;
  /** Recipient-currency units per internal euro (naira or rupiah), indicative. */
  eurNgn: number;
  /** Where eurNgn came from: a live rate or a fixed fallback. */
  rate?: RateInfo;
  balance: { availableEur: number; lockedEur: number; receiverEur: number } | null;
  /** The visitor's guest wallet: its allowance of test money and the id for family "ask" links. Null when shared. */
  wallet?: { publicId: string; allowanceEur: number; spentEur: number; lockedEur: number } | null;
  nodeError?: string;
  nodes: NodeView[];
  channels: ChannelView[];
  projects: SenderProject[];
  drips: Drip[];
  circle: Circle;
  receipts: Receipt[];
  /** Payment requests from family, newest first. Optional so older servers still type-check. */
  requests?: PublicPaymentRequest[];
  /** Airtime, electricity and bank deliveries that followed payments, newest first. */
  deliveries?: Delivery[];
  /** Which delivery providers this server has, and whether they run in test mode. */
  providers?: { airtime: ProviderState; data: ProviderState; electricity: ProviderState; bank: ProviderState };
  inspector?: { actions: ActionTrace[]; rpcLog: RpcLogEntry[] };
  now: number;
}

export interface VendorView {
  mode: Mode;
  corridor: CorridorId;
  eurNgn: number;
  /** Where eurNgn came from: a live rate or a fixed fallback. */
  rate?: RateInfo;
  project: Omit<Project, "vendorToken" | "checker" | "ownerHash"> & { checker?: PublicChecker };
  receipts: Receipt[];
  now: number;
}

/** A stage as the trusted checker sees it. No release key, no link tokens. */
export type CheckerStage = Pick<
  Milestone,
  | "id"
  | "title"
  | "amountEur"
  | "amountNgn"
  | "status"
  | "paymentHash"
  | "lockedAt"
  | "expiresAt"
  | "closedAt"
  | "refundReason"
  | "proof"
  | "receiptId"
  | "latencyMs"
  | "review"
>;

export interface CheckerView {
  mode: Mode;
  corridor: CorridorId;
  eurNgn: number;
  /** Where eurNgn came from: a live rate or a fixed fallback. */
  rate?: RateInfo;
  checker: PublicChecker;
  project: { title: string; vendor: string; windowSec: number; milestones: CheckerStage[] };
  now: number;
}

/**
 * The vendor's "try to take it early" demonstration: the recipient's node is
 * asked to settle a held stage with a random key. Contains no real preimage;
 * only the hash of the random guess.
 */
export interface ClaimAttempt {
  /** "refused" is the expected outcome. "accepted" would be a critical bug. */
  outcome: "refused" | "accepted";
  /** "key_mismatch" when the node said the key does not fit the lock. */
  reason: "key_mismatch" | "other";
  node: NodeKey;
  method: "settle_invoice";
  /** Exactly what the node returned, e.g. "Hash mismatch". */
  nodeMessage: string;
  nodeCode?: number;
  paymentHash: string;
  /** SHA-256 of the random key that was tried. */
  guessHash: string;
  /** Invoice status read back from the node after the attempt, e.g. "Received" (still held). */
  invoiceStatus?: string;
  milestoneStatus: MilestoneStatus;
  amountEur: number;
  ms: number;
  mode: Mode;
  attemptedAt: string;
  /** Minimum wait before the next try on this stage. */
  cooldownMs: number;
}
