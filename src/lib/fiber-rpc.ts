import crypto from "crypto";

export interface FiberRpcResponse<T> {
  jsonrpc: "2.0";
  id: number;
  result?: T;
  error?: { code: number; message: string; data?: unknown };
}

export interface FiberNodeInfo {
  version: string;
  node_id: string;
  node_name?: string;
  addresses?: string[];
  channel_count?: string;
}

export interface FiberChannel {
  channel_id: string;
  pubkey: string;
  local_balance: string;
  remote_balance: string;
  state: { state_name: string };
}

export interface FiberInvoiceResult {
  invoice_address: string;
  invoice: {
    currency: string;
    amount?: string;
    data: {
      payment_hash: string;
      timestamp: string;
    };
  };
}

export class FiberRpcClient {
  constructor(private readonly rpcUrl: string) {}

  async call<T>(method: string, params: unknown[] = []): Promise<T> {
    const res = await fetch(this.rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: Date.now(),
        jsonrpc: "2.0",
        method,
        params,
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Fiber RPC HTTP ${res.status}: ${res.statusText}`);
    }

    const payload = (await res.json()) as FiberRpcResponse<T>;
    if (payload.error) {
      throw new Error(`Fiber RPC [${method}] error ${payload.error.code}: ${payload.error.message}`);
    }
    return payload.result as T;
  }

  nodeInfo() {
    return this.call<FiberNodeInfo>("node_info");
  }

  listChannels(pubkey?: string) {
    return this.call<{ channels: FiberChannel[] }>("list_channels", [pubkey ? { pubkey } : {}]);
  }

  openChannel(pubkey: string, fundingAmountHex: string, isPublic = true) {
    return this.call<{ temporary_channel_id: string }>("open_channel", [
      { pubkey, funding_amount: fundingAmountHex, public: isPublic },
    ]);
  }

  newInvoice(params: {
    amount: string;
    currency: "Fibb" | "Fibt" | "Fibd";
    description: string;
    expiry?: string;
    payment_hash?: string;
    payment_preimage?: string;
  }) {
    return this.call<FiberInvoiceResult>("new_invoice", [params]);
  }

  sendPayment(params: { invoice: string; max_fee_amount?: string }) {
    return this.call<{ payment_hash: string; status: string; fee: string }>("send_payment", [params]);
  }

  settleInvoice(paymentHash: string, paymentPreimage: string) {
    return this.call<null>("settle_invoice", [
      { payment_hash: paymentHash, payment_preimage: paymentPreimage },
    ]);
  }

  cancelInvoice(paymentHash: string) {
    return this.call<null>("cancel_invoice", [{ payment_hash: paymentHash }]);
  }

  getInvoice(paymentHash: string) {
    return this.call<{ status: string }>("get_invoice", [{ payment_hash: paymentHash }]);
  }
}

export function generateHtlcPair() {
  const preimageBytes = crypto.randomBytes(32);
  const paymentPreimage = "0x" + preimageBytes.toString("hex");
  const paymentHash = "0x" + crypto.createHash("sha256").update(preimageBytes).digest("hex");
  return { paymentPreimage, paymentHash };
}

export function eurToShannonsHex(eur: number): string {
  // Hackathon testnet conversion rate: 1 EUR ≈ 100 CKB (1 CKB = 1e8 shannons)
  const shannons = BigInt(Math.max(1, Math.round(eur * 100))) * 100_000_000n;
  return "0x" + shannons.toString(16);
}
