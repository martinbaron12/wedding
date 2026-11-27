import { redirect } from "next/navigation";

/**
 * Samostatná stránka odpočtu zrušená — všetko sa vytvára na /save-the-date
 * (odpočet je tam ako druh). Verejné odkazy /odpocet/<slug> ostávajú.
 */
export default async function CountdownCreatePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) if (typeof v === "string") params.set(k, v);
  const qs = params.toString();
  redirect(`/save-the-date${qs ? `?${qs}` : ""}`);
}
