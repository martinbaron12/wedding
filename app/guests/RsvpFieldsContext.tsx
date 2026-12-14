"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { FormField } from "@/app/lib/rsvp-form";

/**
 * Polia RSVP formulára tejto svadby (/editor/potvrdenie) — admin podľa
 * nich ukazuje len to, čo sa mladomanželia hostí naozaj pýtajú.
 * `null` = stránka formulár nenačítala → zobrazí sa všetko, čo hosť vyplnil.
 */
const RsvpFieldsContext = createContext<FormField[] | null>(null);

export function RsvpFieldsProvider({ fields, children }: { fields: FormField[]; children: ReactNode }) {
  return <RsvpFieldsContext.Provider value={fields}>{children}</RsvpFieldsContext.Provider>;
}

export function useRsvpFields(): FormField[] | null {
  return useContext(RsvpFieldsContext);
}
