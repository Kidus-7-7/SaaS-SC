'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

export type Market = 'buy' | 'rent';

type MarketContextValue = {
  market: Market;
  setMarket: (market: Market) => void;
};

const MarketContext = createContext<MarketContextValue | null>(null);

/** Shares the Buy / Rent choice between the hero search and the listing cards. */
export function MarketProvider({ children }: { children: ReactNode }) {
  const [market, setMarket] = useState<Market>('buy');
  return <MarketContext.Provider value={{ market, setMarket }}>{children}</MarketContext.Provider>;
}

/** Returns null when the component sits outside a MarketProvider. */
export function useMarket() {
  return useContext(MarketContext);
}
