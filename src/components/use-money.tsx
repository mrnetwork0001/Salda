"use client";

import { createContext, useContext, type ReactNode } from "react";
import { money, type Money } from "@/lib/corridors";

/**
 * The corridor's money helper for everything inside the app: formats internal euros in the sender's currency
 * (€ or RM) and amounts in the recipient's (₦ or Rp), and carries the corridor's cast and wording.
 */
const MoneyContext = createContext<Money>(money("eu-ng"));

export function MoneyProvider({ value, children }: { value: Money; children: ReactNode }) {
  return <MoneyContext.Provider value={value}>{children}</MoneyContext.Provider>;
}

export function useMoney(): Money {
  return useContext(MoneyContext);
}
