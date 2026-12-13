// Server-side money helpers: asset configuration and unit conversion.
import type { AssetInfo, Mode, Script } from "./types";

export function getMode(): Mode {
  return process.env.SALDA_FIBER_MODE === "live" ? "live" : "sim";
}

export function getEurNgn(): number {
  return Number(process.env.SALDA_EUR_NGN) || 1710;
}

export function getCurrency(): "Fibb" | "Fibt" | "Fibd" {
  const c = process.env.SALDA_FIBER_CURRENCY;
  return c === "Fibb" || c === "Fibd" ? c : "Fibt";
}

/**
 * The asset the channel is denominated in.
 *
 * - CKB (default): testnet CKB has no real euro price, so we use a fixed demo
 *   peg and say so in the UI.
 * - UDT: a stablecoin channel (for example RUSD). Set SALDA_ASSET=UDT and
 *   SALDA_UDT_TYPE_SCRIPT to the token's type script as JSON.
 */
export function getAsset(): AssetInfo {
  if (process.env.SALDA_ASSET === "UDT") {
    let udtTypeScript: Script | undefined;
    try {
      udtTypeScript = JSON.parse(process.env.SALDA_UDT_TYPE_SCRIPT || "");
    } catch {
      throw new Error("SALDA_ASSET=UDT needs SALDA_UDT_TYPE_SCRIPT set to the token's type script as JSON");
    }
    const symbol = process.env.SALDA_UDT_SYMBOL || "RUSD";
    const unitsPerEur = Number(process.env.SALDA_UNITS_PER_EUR) || 1.08;
    return {
      kind: "UDT",
      symbol,
      decimals: Number(process.env.SALDA_UDT_DECIMALS) || 8,
      unitsPerEur,
      pegNote: `Settles in ${symbol}, a dollar stablecoin. Indicative rate: €1 = ${unitsPerEur} ${symbol}.`,
      udtTypeScript,
    };
  }
  const unitsPerEur = Number(process.env.SALDA_UNITS_PER_EUR) || 100;
  return {
    kind: "CKB",
    symbol: "CKB",
    decimals: 8,
    unitsPerEur,
    pegNote: `Settles in testnet CKB at a fixed demo rate of €1 = ${unitsPerEur} CKB. Testnet coins have no market value.`,
  };
}

export function eurToUnits(eur: number, asset: AssetInfo = getAsset()): bigint {
  // cents * rate(1e6) = euros * 1e8, then scale to the asset's decimals.
  const scaled = BigInt(Math.round(eur * 100)) * BigInt(Math.round(asset.unitsPerEur * 1e6));
  return (scaled * 10n ** BigInt(asset.decimals)) / 100_000_000n;
}

export function unitsToEur(units: bigint, asset: AssetInfo = getAsset()): number {
  return Number(units) / (asset.unitsPerEur * 10 ** asset.decimals);
}

export function toHex(n: bigint | number): string {
  return "0x" + BigInt(n).toString(16);
}

/** Fiber encodes integers as 0x-prefixed hex strings; tolerate plain numbers too. */
export function fromHex(v: string | number | null | undefined): bigint {
  if (v === null || v === undefined || v === "") return 0n;
  return BigInt(v);
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
