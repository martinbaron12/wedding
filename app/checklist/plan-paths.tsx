"use client";

import { createContext, useContext } from "react";

/**
 * Cesty k checklistu a rozpočtu — v administrácii svadby /checklist a
 * /rozpocet, v bezplatnom plánovači /planovac a /planovac/rozpocet.
 */
export type PlanPaths = { checklist: string; budget: string };

const PlanPathsContext = createContext<PlanPaths>({ checklist: "/checklist", budget: "/rozpocet" });

export function PlanPathsProvider({ value, children }: { value: PlanPaths; children: React.ReactNode }) {
  return <PlanPathsContext.Provider value={value}>{children}</PlanPathsContext.Provider>;
}

export function usePlanPaths(): PlanPaths {
  return useContext(PlanPathsContext);
}
