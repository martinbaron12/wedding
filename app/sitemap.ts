import type { MetadataRoute } from "next";

import { currentOrigin, isPlatformHost } from "./lib/wedding";

/** Verejné stránky hlavnej domény. Na doméne svadby prázdna. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!(await isPlatformHost())) return [];
  const origin = await currentOrigin();
  return [
    { url: `${origin}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${origin}/save-the-date`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${origin}/planovac`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${origin}/registracia`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${origin}/kontakt`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${origin}/obchodne-podmienky`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${origin}/ochrana-osobnych-udajov`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
