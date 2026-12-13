// Numbers behind the fee comparison. Keep the source next to each figure.

/**
 * Global average cost of sending USD 200 across borders, as a share of the
 * amount. Source: World Bank, Remittance Prices Worldwide, Q1 2025. The same
 * dataset ranks Sub-Saharan Africa as the most expensive region to send to,
 * so this understates the Nigeria corridor. Refresh when a newer quarter is out.
 */
export const TYPICAL_TRANSFER_PCT = 6.49;
export const TYPICAL_TRANSFER_SOURCE = "World Bank Remittance Prices Worldwide, Q1 2025 (global average for $200)";
export const TYPICAL_TRANSFER_URL = "https://remittanceprices.worldbank.org";

/** Salda's planned service fee. Not charged in this build. */
export const SALDA_SERVICE_PCT = 0.4;

/** Routing fee used when no payment has been measured yet. */
export const DEFAULT_NETWORK_PCT = 0.1;
