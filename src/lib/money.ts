// Server-side money helpers: asset configuration and unit conversion.
import { formatCurrency, getCorridor, money, round6, type Money } from "./corridors";
import { getFx, rateInfo } from "./fx";
import type { AssetInfo, Mode, RateInfo, Script } from "./types";
import { currentCorridor } from "./world";

export function getMode(): Mode {
  return process.env.SALDA_FIBER_MODE === "live" ? "live" : "sim";
}

/**
 * Recipient-currency units per internal euro in the current world, from the
 * live rate source: naira per euro for Europe → Nigeria, and for Malaysia →
 * Indonesia rupiah per ringgit (live) times the app's fixed ringgit per internal
 * euro. SALDA_EUR_NGN, if set, pins the naira rate (for a reproducible demo).
 * Views carry it as `eurNgn` for backward compatibility.
 */
export function recipientPerEur(): number {
  const c = getCorridor(currentCorridor());
  const { rates } = getFx();
  if (c.id === "eu-ng") return Number(process.env.SALDA_EUR_NGN) || rates.NGN;
  return c.sender.perEur * (rates.IDR / rates.MYR);
}

/** Where recipientPerEur() came from, for the views. */
export function currentRateInfo(): RateInfo {
  const info = rateInfo();
  if (getCorridor(currentCorridor()).id === "eu-ng" && Number(process.env.SALDA_EUR_NGN)) {
    return { ...info, live: false, asOf: "" };
  }
  return info;
}

/** Money formatting and conversion for the current world. */
export function worldMoney(): Money {
  return money(currentCorridor(), recipientPerEur());
}

/**
 * Check an amount the sender typed (sent as internal euros) against limits in
 * the sender's currency, and normalise it so it maps back to a whole cent of
 * that currency: RM50 is stored as €10.416667, never €10.42.
 */
export function checkSendAmount(amountEur: number, min: number, max: number, what: string): number {
  const m = worldMoney();
  const inSend = Math.round(m.toSend(amountEur) * 100) / 100;
  if (!Number.isFinite(inSend) || inSend < min || inSend > max) {
    throw new Error(`${what} must be between ${formatCurrency(m.send, min)} and ${formatCurrency(m.send, max)}`);
  }
  return round6(inSend / m.corridor.sender.perEur);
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
      pegNote: `Settles in ${symbol}, a dollar stablecoin. Indicative rate: ${pegLine(unitsPerEur, symbol)}.`,
      udtTypeScript,
    };
  }
  const unitsPerEur = Number(process.env.SALDA_UNITS_PER_EUR) || 100;
  return {
    kind: "CKB",
    symbol: "CKB",
    decimals: 8,
    unitsPerEur,
    pegNote: `Settles in testnet CKB at a fixed demo rate of ${pegLine(unitsPerEur, "CKB")}. Testnet coins have no market value.`,
  };
}

/** "€1 = 100 CKB", or in the sender's currency of the current corridor: "RM1 = 20.83 CKB". */
function pegLine(unitsPerEur: number, symbol: string): string {
  const send = getCorridor(currentCorridor()).sender;
  const per = unitsPerEur / send.perEur;
  const shown = Number.isInteger(per) ? String(per) : per.toFixed(2);
  return `${formatCurrency(send.currency, 1, 0)} = ${shown} ${symbol}`;
}

export function eurToUnits(eur: number, asset: AssetInfo = getAsset()): bigint {
  // micro-euros * rate(1e6) = euros * 1e12, then scale to the asset's decimals.
  // Micro-euros (not cents) so an amount typed in another currency, e.g. RM50 =
  // €10.416667, keeps its exact value. Whole-cent amounts give the same result as before.
  const scaled = BigInt(Math.round(eur * 1e6)) * BigInt(Math.round(asset.unitsPerEur * 1e6));
  return (scaled * 10n ** BigInt(asset.decimals)) / 1_000_000_000_000n;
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
