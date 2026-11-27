import type { MetadataRoute } from "next";

import { currentOrigin, isPlatformHost } from "./lib/wedding";
import { WEDDING_SITE_READY } from "./odpocet/lib/launch";

/** Verejné stránky hlavnej domény. Na doméne svadby prázdna. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!(await isPlatformHost())) return [];
  const origin = await currentOrigin();
  // Kým svadobná stránka nie je spustená, indexuje sa iba Save the Date.
  if (!WEDDING_SITE_READY) {
    return [
      { url: `${origin}/save-the-date`, changeFrequency: "weekly", priority: 1 },
      { url: `${origin}/kontakt`, changeFrequency: "yearly", priority: 0.3 },
      { url: `${origin}/obchodne-podmienky`, changeFrequency: "yearly", priority: 0.2 },
      { url: `${origin}/ochrana-osobnych-udajov`, changeFrequency: "yearly", priority: 0.2 },
    ];
  }
  return [
    { url: `${origin}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${origin}/save-the-date`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${origin}/registracia`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${origin}/kontakt`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${origin}/obchodne-podmienky`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${origin}/ochrana-osobnych-udajov`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
