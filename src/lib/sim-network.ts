// In-process simulation of three Fiber nodes (Milan → Salda hub → Lagos).
//
// It answers the same JSON-RPC methods, with the same field names and hex
// encodings, as a real fnn node. That lets the whole app run one code path:
// in simulated mode requests land here, in live mode they go over HTTP.
// Nothing in this file touches a network or a blockchain.

import { createHash, randomBytes } from "crypto";
import { FiberRpcError } from "./fiber-rpc";
import type { ChannelResult, InvoiceStatus, PaymentStatus } from "./fiber-rpc";
import { eurToUnits, fromHex, toHex } from "./money";
import type { NodeKey } from "./types";

interface SimChannel {
  id: string;
  a: NodeKey;
  b: NodeKey;
  balA: string;
  balB: string;
  /** Amount offered a → b that is still held. */
  heldAtoB: string;
  createdAt: number;
}

interface SimInvoice {
  node: NodeKey;
  address: string;
  amount: string;
  status: InvoiceStatus;
  preimage?: string;
  hashAlgorithm: string;
  createdAt: number;
  expirySec: number;
  description?: string;
}

interface SimPayment {
  status: PaymentStatus;
  amount: string;
  fee: string;
  createdAt: number;
  updatedAt: number;
  preimage?: string;
  failedError?: string;
}

export interface SimState {
  channels: SimChannel[];
  invoices: Record<string, SimInvoice>;
  payments: Record<string, SimPayment>;
}

/** The hub charges 0.1% to forward a payment, like a real routing node would. */
const HUB_FEE_PPM = 1000n;

const fakeKey = (name: string) =>
  "02" + createHash("sha256").update(`salda-sim-${name}`).digest("hex");
const PUBKEYS: Record<NodeKey, string> = {
  milan: fakeKey("milan"),
  hub: fakeKey("hub"),
  lagos: fakeKey("lagos"),
  // Not simulated: in simulated mode the recipient node stands in for the builder's node.
  chinedu: fakeKey("chinedu"),
  // Not simulated: a sender's own wallet needs live nodes.
  lsp: fakeKey("lsp"),
};

export function freshSimState(): SimState {
  const now = Date.now();
  const id = (n: string) => "0x" + createHash("sha256").update(`salda-sim-channel-${n}`).digest("hex");
  return {
    channels: [
      {
        id: id("milan-hub"),
        a: "milan",
        b: "hub",
        balA: toHex(eurToUnits(500)),
        balB: toHex(eurToUnits(100)),
        heldAtoB: "0x0",
        createdAt: now,
      },
      {
        id: id("hub-lagos"),
        a: "hub",
        b: "lagos",
        balA: toHex(eurToUnits(900)),
        balB: toHex(eurToUnits(60)),
        heldAtoB: "0x0",
        createdAt: now,
      },
    ],
    invoices: {},
    payments: {},
  };
}

function hashPreimage(preimage: string, algorithm: string): string {
  if (algorithm !== "sha256") {
    throw new FiberRpcError("The simulator only implements hash_algorithm sha256", -32602);
  }
  return "0x" + createHash("sha256").update(Buffer.from(preimage.slice(2), "hex")).digest("hex");
}

function normHash(v: unknown, name: string): string {
  if (typeof v !== "string" || !/^(0x)?[0-9a-fA-F]{64}$/.test(v)) {
    throw new FiberRpcError(`Invalid params: ${name} must be a 32-byte hex string`, -32602);
  }
  return (v.startsWith("0x") ? v : "0x" + v).toLowerCase();
}

function expireInvoices(state: SimState) {
  const now = Date.now();
  for (const inv of Object.values(state.invoices)) {
    if (inv.status === "Open" && now > inv.createdAt + inv.expirySec * 1000) inv.status = "Expired";
  }
}

function paymentResult(hash: string, p: SimPayment) {
  return {
    payment_hash: hash,
    payment_preimage: p.status === "Success" ? p.preimage ?? null : null,
    status: p.status,
    created_at: toHex(p.createdAt),
    last_updated_at: toHex(p.updatedAt),
    failed_error: p.failedError ?? null,
    fee: p.fee,
  };
}

function invoiceResult(hash: string, inv: SimInvoice) {
  return {
    invoice_address: inv.address,
    invoice: {
      currency: "Fibt",
      amount: inv.amount,
      data: { payment_hash: hash, timestamp: toHex(inv.createdAt) },
    },
    status: inv.status,
  };
}

function hop(state: SimState, from: NodeKey, to: NodeKey): SimChannel {
  const ch = state.channels.find((c) => c.a === from && c.b === to);
  if (!ch) throw new FiberRpcError("Failed to build route: no path found", -32000);
  return ch;
}

const sub = (a: string, b: bigint) => toHex(fromHex(a) - b);
const add = (a: string, b: bigint) => toHex(fromHex(a) + b);

/** Move held funds to the far side of each hop: the payment is final. */
function settleHops(state: SimState, amount: bigint, fee: bigint) {
  const first = hop(state, "milan", "hub");
  const second = hop(state, "hub", "lagos");
  first.heldAtoB = sub(first.heldAtoB, amount + fee);
  first.balA = sub(first.balA, amount + fee);
  first.balB = add(first.balB, amount + fee);
  second.heldAtoB = sub(second.heldAtoB, amount);
  second.balA = sub(second.balA, amount);
  second.balB = add(second.balB, amount);
}

/** Release held funds back to the sender: nothing moved. */
function releaseHops(state: SimState, amount: bigint, fee: bigint) {
  const first = hop(state, "milan", "hub");
  const second = hop(state, "hub", "lagos");
  first.heldAtoB = sub(first.heldAtoB, amount + fee);
  second.heldAtoB = sub(second.heldAtoB, amount);
}

export function simRpc(state: SimState, node: NodeKey, method: string, params: Record<string, unknown>): unknown {
  expireInvoices(state);
  const now = Date.now();

  switch (method) {
    case "node_info":
      return {
        version: "salda-simulator",
        commit_hash: "simulated",
        pubkey: PUBKEYS[node],
        node_name: `sim-${node}`,
        addresses: [],
        channel_count: toHex(state.channels.filter((c) => c.a === node || c.b === node).length),
        peers_count: toHex(node === "hub" ? 2 : 1),
      };

    case "list_channels": {
      const channels: ChannelResult[] = state.channels
        .filter((c) => c.a === node || c.b === node)
        .map((c) => {
          const isA = c.a === node;
          return {
            channel_id: c.id,
            is_public: true,
            channel_outpoint: null,
            pubkey: PUBKEYS[isA ? c.b : c.a],
            funding_udt_type_script: null,
            state: { state_name: "CHANNEL_READY", state_flags: [] },
            local_balance: isA ? c.balA : c.balB,
            offered_tlc_balance: isA ? c.heldAtoB : "0x0",
            remote_balance: isA ? c.balB : c.balA,
            received_tlc_balance: isA ? "0x0" : c.heldAtoB,
            enabled: true,
            tlc_fee_proportional_millionths: toHex(HUB_FEE_PPM),
          };
        });
      return { channels };
    }

    case "new_invoice": {
      const amount = fromHex(params.amount as string);
      if (amount <= 0n) throw new FiberRpcError("Invalid params: amount must be positive", -32602);
      const algorithm = (params.hash_algorithm as string) ?? "ckb_hash";
      if (params.payment_preimage && params.payment_hash) {
        throw new FiberRpcError("Invalid params: payment_preimage and payment_hash are mutually exclusive", -32602);
      }
      let preimage: string | undefined;
      let hash: string;
      if (params.payment_hash) {
        hash = normHash(params.payment_hash, "payment_hash");
      } else {
        preimage = params.payment_preimage
          ? normHash(params.payment_preimage, "payment_preimage")
          : "0x" + randomBytes(32).toString("hex");
        hash = hashPreimage(preimage, algorithm);
      }
      if (state.invoices[hash]) throw new FiberRpcError("Invoice with this payment hash already exists", -32000);
      const inv: SimInvoice = {
        node,
        address: "fibt1sim" + randomBytes(20).toString("hex"),
        amount: toHex(amount),
        status: "Open",
        preimage,
        hashAlgorithm: algorithm,
        createdAt: now,
        expirySec: Number(fromHex((params.expiry as string) ?? "0xe10")),
        description: params.description as string | undefined,
      };
      state.invoices[hash] = inv;
      const { status: _status, ...created } = invoiceResult(hash, inv);
      return created;
    }

    case "get_invoice": {
      const hash = normHash(params.payment_hash, "payment_hash");
      const inv = state.invoices[hash];
      if (!inv || inv.node !== node) throw new FiberRpcError("Invoice not found", -32000);
      return invoiceResult(hash, inv);
    }

    case "send_payment": {
      const found = Object.entries(state.invoices).find(([, i]) => i.address === params.invoice);
      if (!found) throw new FiberRpcError("Invalid params: cannot parse invoice", -32602);
      const [hash, inv] = found;
      // A failed session may be retried with a fresh attempt, as fnn allows; a
      // live or completed one may not.
      const existing = state.payments[hash];
      if (existing && existing.status !== "Failed") throw new FiberRpcError("Payment session already exists", -32000);
      const amount = fromHex(inv.amount);
      const fee = (amount * HUB_FEE_PPM) / 1_000_000n;
      const payment: SimPayment = { status: "Created", amount: inv.amount, fee: toHex(fee), createdAt: now, updatedAt: now };
      state.payments[hash] = payment;

      const first = hop(state, node, "hub");
      const second = hop(state, "hub", inv.node);
      const spendable = (c: SimChannel) => fromHex(c.balA) - fromHex(c.heldAtoB);
      if (inv.status !== "Open") {
        payment.status = "Failed";
        payment.failedError = `InvoiceNotPayable: invoice is ${inv.status}`;
      } else if (spendable(first) < amount + fee || spendable(second) < amount) {
        payment.status = "Failed";
        payment.failedError = "Failed to build route: insufficient balance on the path";
      } else {
        first.heldAtoB = add(first.heldAtoB, amount + fee);
        second.heldAtoB = add(second.heldAtoB, amount);
        if (inv.preimage) {
          settleHops(state, amount, fee);
          inv.status = "Paid";
          payment.status = "Success";
          payment.preimage = inv.preimage;
        } else {
          // Hold invoice: funds stay locked until settle_invoice or cancel_invoice.
          inv.status = "Received";
          payment.status = "Inflight";
        }
      }
      return paymentResult(hash, payment);
    }

    case "get_payment": {
      const hash = normHash(params.payment_hash, "payment_hash");
      const payment = state.payments[hash];
      if (!payment) throw new FiberRpcError("Payment session not found", -32000);
      return paymentResult(hash, payment);
    }

    case "settle_invoice": {
      // Same checks, in the same order and with the same messages, as fnn's
      // NetworkActorState::settle_invoice (SettleInvoiceError in invoice/store.rs),
      // which the RPC layer returns as code -32000 with no data:
      // not found → hash of the preimage ≠ payment hash → invoice status.
      const hash = normHash(params.payment_hash, "payment_hash");
      const preimage = normHash(params.payment_preimage, "payment_preimage");
      const inv = state.invoices[hash];
      if (!inv || inv.node !== node) throw new FiberRpcError("Invoice not found", -32000);
      if (hashPreimage(preimage, inv.hashAlgorithm) !== hash) {
        throw new FiberRpcError("Hash mismatch", -32000);
      }
      if (inv.status !== "Received") {
        const why: Record<string, string> = {
          Open: "Invoice is still open",
          Cancelled: "Invoice is already cancelled",
          Expired: "Invoice is already expired",
          Paid: "Invoice is already paid",
        };
        throw new FiberRpcError(why[inv.status] ?? `Internal error: invoice is ${inv.status}`, -32000);
      }
      const payment = state.payments[hash];
      settleHops(state, fromHex(inv.amount), fromHex(payment.fee));
      inv.status = "Paid";
      inv.preimage = preimage;
      payment.status = "Success";
      payment.preimage = preimage;
      payment.updatedAt = now;
      return null;
    }

    case "cancel_invoice": {
      const hash = normHash(params.payment_hash, "payment_hash");
      const inv = state.invoices[hash];
      if (!inv || inv.node !== node) throw new FiberRpcError("Invoice not found", -32000);
      if (inv.status === "Paid" || inv.status === "Cancelled") {
        throw new FiberRpcError(`Invoice cannot be cancelled while ${inv.status}`, -32000);
      }
      const payment = state.payments[hash];
      if (inv.status === "Received" && payment) {
        releaseHops(state, fromHex(inv.amount), fromHex(payment.fee));
        payment.status = "Failed";
        payment.failedError = "Invoice cancelled by the receiver";
        payment.updatedAt = now;
      }
      inv.status = "Cancelled";
      return invoiceResult(hash, inv);
    }

    default:
      throw new FiberRpcError(`Method not found: ${method}`, -32601);
  }
}

/** A small artificial delay so simulated payments do not look impossibly fast. */
export function simDelayMs(method: string): number {
  if (method === "send_payment" || method === "settle_invoice") return 25 + Math.floor(Math.random() * 30);
  return 2;
}
