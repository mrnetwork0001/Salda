// Corridors: the same product told for two diaspora routes.
//
//   eu-ng  Europe → Nigeria     Milan → Lagos, EUR → NGN, savings circle "Ajo / Esusu"
//   my-id  Malaysia → Indonesia Kuala Lumpur → Surabaya, MYR → IDR, savings circle "Arisan"
//
// Every amount is still stored in Salda's internal unit, the euro (`amountEur`
// everywhere, and the asset peg in money.ts). A corridor only changes how
// amounts are shown and typed: the sender's currency (EUR or MYR) and the
// recipient's currency (NGN or IDR), plus the names, cities and wording.
//
// Safe to import from both server and client code: no Node APIs here.

export type CorridorId = "eu-ng" | "my-id";

export const DEFAULT_CORRIDOR: CorridorId = "eu-ng";
export const CORRIDOR_IDS: CorridorId[] = ["eu-ng", "my-id"];

export function isCorridorId(v: unknown): v is CorridorId {
  return v === "eu-ng" || v === "my-id";
}

export function corridorIdOf(v: unknown): CorridorId {
  return isCorridorId(v) ? v : DEFAULT_CORRIDOR;
}

export interface Currency {
  code: "EUR" | "MYR" | "NGN" | "IDR";
  symbol: string;
  /** Plain name used in sentences: "euros", "naira". */
  name: string;
  /** Locale used for digit grouping. id-ID groups with dots: Rp 195.000. */
  locale: string;
  /** Decimals shown for ordinary amounts. */
  decimals: 0 | 2;
  /** Put a non-breaking space between symbol and number ("Rp 195.000"). */
  spaced?: boolean;
  flag: string;
}

export interface CircleSeedMember {
  id: string;
  name: string;
  city: string;
}

export interface Corridor {
  id: CorridorId;
  /** "Europe → Nigeria" */
  label: string;
  /** Short form for tight spaces: "EU → NG". */
  short: string;
  sender: {
    currency: Currency;
    /** Sender currency per internal euro. */
    perEur: number;
    city: string;
    /** "Milan, Italy" */
    place: string;
    region: string;
    flag: string;
  };
  recipient: {
    currency: Currency;
    /** Recipient currency per internal euro (indicative). */
    perEur: number;
    city: string;
    place: string;
    country: string;
    flag: string;
  };
  /** Where the indicative rates come from, shown next to them. */
  rateNote: string;
  people: {
    /** How the sender calls their mother: "Mum", "Ibu". */
    mum: string;
    /** Who may ask for money on the request page. First is the default. */
    askers: string[];
    builder: { name: string; business: string; area: string };
    checker: { name: string; relationship: string };
  };
  project: {
    title: string;
    /** Stage amounts in the sender's currency. */
    stages: { title: string; amount: number }[];
    /** What the sender cannot see from abroad, e.g. "the roof". */
    roofLine: string;
  };
  circle: {
    /** Local name of a rotating savings circle. */
    name: string;
    /** Eyebrow line: "Ajo / Esusu". */
    longName: string;
    /** Name of the family's own circle. */
    groupName: string;
    /** Contribution in the sender's currency. */
    contribution: number;
    members: CircleSeedMember[];
    /** "Saving together with relatives, Ajo style" */
    blurb: string;
  };
  send: {
    quickAmounts: number[];
    defaultAmount: number;
    /** Limits in the sender's currency. */
    min: number;
    max: number;
    dailyDefault: number;
    dailyMin: number;
    dailyMax: number;
    stageMin: number;
    stageMax: number;
    meterExample: string;
    phoneExample: string;
    electricityHint: string;
  };
  request: {
    /** Smallest request, in the recipient's currency. */
    minLocal: number;
    /** Quick picks on the asking page, in the recipient's currency. */
    quickLocal: number[];
    defaultLocal: number;
  };
}

const EUR: Currency = { code: "EUR", symbol: "€", name: "euros", locale: "en-GB", decimals: 2, flag: "🇪🇺" };
const MYR: Currency = { code: "MYR", symbol: "RM", name: "ringgit", locale: "en-MY", decimals: 2, flag: "🇲🇾" };
const NGN: Currency = { code: "NGN", symbol: "₦", name: "naira", locale: "en-GB", decimals: 0, flag: "🇳🇬" };
const IDR: Currency = { code: "IDR", symbol: "Rp", name: "rupiah", locale: "id-ID", decimals: 0, spaced: true, flag: "🇮🇩" };

/**
 * Indicative rates, not live quotes.
 *
 * EUR → NGN 1,710: the app's long-standing demo rate (override with SALDA_EUR_NGN).
 *
 * Malaysia → Indonesia, set 15 Dec 2026 from approximate mid-2026 market levels:
 *   EUR → MYR 4.80, and MYR → IDR 4,350 (public converters showed roughly
 *   4,340–4,380 IDR per ringgit in Jul–Aug 2026), so EUR → IDR = 4.80 × 4,350
 *   = 20,880. Refresh both before quoting them anywhere that matters.
 */
export const EUR_MYR = 4.8;
export const MYR_IDR = 4350;

export const CORRIDORS: Record<CorridorId, Corridor> = {
  "eu-ng": {
    id: "eu-ng",
    label: "Europe → Nigeria",
    short: "EU → NG",
    sender: { currency: EUR, perEur: 1, city: "Milan", place: "Milan, Italy", region: "Europe", flag: "🇪🇺" },
    recipient: { currency: NGN, perEur: 1710, city: "Lagos", place: "Lagos, Nigeria", country: "Nigeria", flag: "🇳🇬" },
    rateNote: "Indicative rate, not a live quote",
    people: {
      mum: "Mum",
      askers: ["Mum", "Dad", "Grandma", "Auntie"],
      builder: { name: "Chinedu", business: "Chinedu Building Supplies", area: "Lekki, Lagos" },
      checker: { name: "Amaka O.", relationship: "Sister in Lagos" },
    },
    project: {
      title: "New roof, family house in Lekki",
      stages: [
        { title: "Materials delivered", amount: 150 },
        { title: "Labour: roof fitted", amount: 90 },
        { title: "Final check", amount: 40 },
      ],
      roofLine: "Cannot see the roof from Milan?",
    },
    circle: {
      name: "Ajo",
      longName: "Ajo / Esusu",
      groupName: "Milan ↔ Lagos Family Circle",
      contribution: 25,
      members: [
        { id: "m1", name: "You", city: "Milan" },
        { id: "m2", name: "Tunde A.", city: "Rome" },
        { id: "m3", name: "Damilola K.", city: "Berlin" },
        { id: "m4", name: "Amaka O.", city: "Lagos" },
      ],
      blurb: "Saving together with relatives, Ajo style",
    },
    send: {
      quickAmounts: [4, 10, 25, 50],
      defaultAmount: 4,
      min: 0.5,
      max: 500,
      dailyDefault: 5,
      dailyMin: 0.5,
      dailyMax: 50,
      stageMin: 1,
      stageMax: 500,
      meterExample: "4512 9012 334",
      phoneExample: "0803 555 0142",
      electricityHint: "Prepaid meter",
    },
    request: { minLocal: 500, quickLocal: [5000, 10000, 20000, 50000], defaultLocal: 20000 },
  },
  "my-id": {
    id: "my-id",
    label: "Malaysia → Indonesia",
    short: "MY → ID",
    sender: {
      currency: MYR,
      perEur: EUR_MYR,
      city: "Kuala Lumpur",
      place: "Kuala Lumpur, Malaysia",
      region: "Malaysia",
      flag: "🇲🇾",
    },
    recipient: {
      currency: IDR,
      perEur: EUR_MYR * MYR_IDR,
      city: "Surabaya",
      place: "Surabaya, Indonesia",
      country: "Indonesia",
      flag: "🇮🇩",
    },
    rateNote: "Indicative rate, not a live quote",
    people: {
      mum: "Ibu",
      askers: ["Ibu", "Bapak", "Nenek", "Tante"],
      builder: { name: "Pak Budi", business: "Budi Jaya Bangunan", area: "Rungkut, Surabaya" },
      checker: { name: "Siti R.", relationship: "Sister in Surabaya" },
    },
    project: {
      title: "New roof, family house in Rungkut",
      stages: [
        { title: "Materials delivered", amount: 700 },
        { title: "Labour: roof fitted", amount: 450 },
        { title: "Final check", amount: 200 },
      ],
      roofLine: "Cannot see the roof from Kuala Lumpur?",
    },
    circle: {
      name: "Arisan",
      longName: "Arisan",
      groupName: "KL ↔ Surabaya Family Arisan",
      contribution: 100,
      members: [
        { id: "m1", name: "You", city: "Kuala Lumpur" },
        { id: "m2", name: "Dewi S.", city: "Singapore" },
        { id: "m3", name: "Rudi H.", city: "Jakarta" },
        { id: "m4", name: "Siti R.", city: "Surabaya" },
      ],
      blurb: "Saving together with relatives, arisan style",
    },
    send: {
      quickAmounts: [20, 50, 100, 200],
      defaultAmount: 20,
      min: 2,
      max: 2400,
      dailyDefault: 20,
      dailyMin: 2,
      dailyMax: 240,
      stageMin: 5,
      stageMax: 2400,
      meterExample: "5321 7788 0912",
      phoneExample: "0812 3456 7890",
      electricityHint: "PLN token",
    },
    request: { minLocal: 10000, quickLocal: [50000, 100000, 250000, 500000], defaultLocal: 100000 },
  },
};

export function getCorridor(id: unknown): Corridor {
  return CORRIDORS[corridorIdOf(id)];
}

// ---------- Money in a corridor ----------

const NBSP = " ";

/** Format an amount in a currency: €12.50, RM50.00, ₦20,000, Rp 195.000. */
export function formatCurrency(cur: Currency, amount: number, digits: number = cur.decimals): string {
  const n = digits === 0 ? Math.round(amount) : amount;
  const body = n.toLocaleString(cur.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return cur.symbol + (cur.spaced ? NBSP : "") + body;
}

/** Round to six decimals: precise enough to carry any sender-currency cent through the internal euro. */
export function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

export interface Money {
  corridor: Corridor;
  send: Currency;
  local: Currency;
  /** Recipient currency per internal euro actually in use (the server may override it). */
  localPerEur: number;
  /** Internal euros → sender currency, as a number. */
  toSend(eur: number): number;
  /** Sender currency → internal euros. */
  fromSend(amount: number): number;
  /** Internal euros → recipient currency, as a number. */
  toLocal(eur: number): number;
  /** Format internal euros in the sender's currency. */
  s(eur: number, digits?: number): string;
  /** Format a network fee (tiny amounts get more decimals). */
  fee(eur: number): string;
  /** Format an amount already in the recipient's currency. */
  l(amountLocal: number): string;
  /** Format internal euros in the recipient's currency. */
  lOfEur(eur: number): string;
  /** "€1 = ₦1,710" or "RM1 = Rp 4.350". */
  rate: string;
}

export function money(corridorId: unknown, localPerEur?: number): Money {
  const corridor = getCorridor(corridorId);
  const send = corridor.sender.currency;
  const local = corridor.recipient.currency;
  const perLocal = localPerEur && localPerEur > 0 ? localPerEur : corridor.recipient.perEur;
  const toSend = (eur: number) => eur * corridor.sender.perEur;
  const s = (eur: number, digits?: number) => formatCurrency(send, toSend(eur), digits ?? send.decimals);
  return {
    corridor,
    send,
    local,
    localPerEur: perLocal,
    toSend,
    fromSend: (amount: number) => round6(amount / corridor.sender.perEur),
    toLocal: (eur: number) => eur * perLocal,
    s,
    fee: (eur: number) => {
      const v = toSend(eur);
      if (v === 0) return formatCurrency(send, 0, 2);
      if (v < 0.01) return send.symbol + v.toFixed(4);
      return formatCurrency(send, v, 2);
    },
    l: (amountLocal: number) => formatCurrency(local, amountLocal),
    lOfEur: (eur: number) => formatCurrency(local, eur * perLocal),
    rate: `${formatCurrency(send, 1, 0)} = ${formatCurrency(local, perLocal / corridor.sender.perEur)}`,
  };
}

/** Where a view's exchange rate came from, as the views carry it. */
export interface RateSource {
  live: boolean;
  asOf: string;
  provider?: string;
}

/** "live rate" or "indicative", for short labels next to a rate. */
export function rateWord(rate?: RateSource | null): string {
  return rate?.live ? "live rate" : "indicative";
}

/** One line on where the rate came from: "Live rate from ExchangeRate-API, updated 15 Dec, 00:02 UTC". */
export function rateSourceLine(rate?: RateSource | null): string {
  if (!rate?.live) return "Indicative rate, not a live quote";
  const when = rate.asOf
    ? new Date(rate.asOf).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC"
    : "";
  return `Live rate from ${rate.provider ?? "the market"}${when ? `, updated ${when}` : ""}`;
}

/** The money helper for any view that carries a corridor and an indicative rate. */
export function moneyOf(view: { corridor?: CorridorId; eurNgn?: number } | null | undefined): Money {
  return money(view?.corridor, view?.eurNgn);
}
