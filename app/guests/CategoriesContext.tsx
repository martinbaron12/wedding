"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { GuestCategoryRow } from "@/db/schema";

/**
 * Kategórie aktuálnej svadby pre klientske komponenty (tabuľka hostí,
 * filtre, pozvánky, zasadací poriadok) — bez preposielania cez props
 * cez niekoľko úrovní. Stránka ich načíta na serveri a obalí nimi obsah.
 */
const CategoriesContext = createContext<GuestCategoryRow[]>([]);

export function CategoriesProvider({
  categories,
  children,
}: {
  categories: GuestCategoryRow[];
  children: ReactNode;
}) {
  return <CategoriesContext.Provider value={categories}>{children}</CategoriesContext.Provider>;
}

export function useCategories(): GuestCategoryRow[] {
  return useContext(CategoriesContext);
}
