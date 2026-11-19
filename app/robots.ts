import type { MetadataRoute } from "next";

import { currentOrigin, isPlatformHost } from "./lib/wedding";

/**
 * Hlavná doména (landing, podmienky) sa indexuje. Stránky svadieb nie —
 * sú súkromné, hostia dostanú odkaz a vo vyhľadávaní ich mať netreba.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!(await isPlatformHost())) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  const origin = await currentOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/moje-svadby", "/login", "/nove-heslo", "/zabudnute-heslo", "/prechod", "/api/"],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
