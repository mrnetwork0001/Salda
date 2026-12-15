// Banks and e-wallets the send screen offers for cash-out, shared by the server
// and the browser. Nigerian codes are Flutterwave's (CBN) bank codes; Indonesian
// codes are Xendit payout channel codes.

export const NG_BANKS = [
  { code: "044", name: "Access Bank" },
  { code: "058", name: "GTBank" },
  { code: "057", name: "Zenith Bank" },
  { code: "011", name: "First Bank" },
  { code: "033", name: "UBA" },
  { code: "232", name: "Sterling Bank" },
  { code: "50515", name: "Moniepoint" },
  { code: "100004", name: "OPay" },
];

export const ID_CHANNELS = [
  { code: "ID_BCA", name: "BCA" },
  { code: "ID_BRI", name: "BRI" },
  { code: "ID_BNI", name: "BNI" },
  { code: "ID_MANDIRI", name: "Mandiri" },
  { code: "ID_DANA", name: "DANA" },
  { code: "ID_OVO", name: "OVO" },
];

/** Test values the providers document for their test modes. */
export const TEST_VALUES = {
  /** VTpass sandbox: the meter that succeeds and returns a test token. */
  meter: "1111111111111",
  /** Flutterwave test mode: an account that resolves (Access Bank). */
  ngAccount: { bank: "044", account: "0690000031" },
  /** Xendit test mode: any account number succeeds. */
  idAccount: { bank: "ID_BCA", account: "1234567890", holder: "Ibu Sari" },
};
