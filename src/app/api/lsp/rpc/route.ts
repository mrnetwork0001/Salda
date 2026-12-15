import { NextRequest, NextResponse } from "next/server";
import { saveDb } from "@/lib/db";
import { RelayRefused, relayTenant } from "@/lib/gateway";
import { walletOf } from "@/lib/wallet-auth";
import { runAsWallet } from "@/lib/world";

export const dynamic = "force-dynamic";

// The sender's own wallet talks to the LSP through here: one JSON-RPC call per
// request, with the browser's own tenant token, passed on unchanged. The LSP's
// RPC port stays private; Salda adds no credentials of its own.

const MAX_BODY = 512 * 1024;

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") ?? "";
  const token = /^Bearer ([A-Za-z0-9_\-.=+/]{16,4096})$/.exec(auth)?.[1];
  if (!token) return NextResponse.json({ error: "A tenant token is required" }, { status: 401 });
  const text = await req.text();
  if (text.length > MAX_BODY) return NextResponse.json({ error: "Request too large" }, { status: 413 });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  // Logged calls land in this browser's own Inspector.
  return runAsWallet(walletOf(req), async () => {
    try {
      const { status, payload, logged } = await relayTenant(body, token);
      if (logged) saveDb();
      return NextResponse.json(payload, { status: status === 200 ? 200 : status });
    } catch (err) {
      if (err instanceof RelayRefused) {
        return NextResponse.json({ jsonrpc: "2.0", id: body.id ?? null, error: { code: -32601, message: err.message } });
      }
      throw err;
    }
  });
}
