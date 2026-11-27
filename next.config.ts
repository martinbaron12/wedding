import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server otváraný z mobilu cez IP Macu v lokálnej sieti — bez toho
  // Next zablokuje dev skripty / HMR a stránka sa nehydratuje.
  allowedDevOrigins: ["10.0.0.40"],

  // Verejné odkazy sa presunuli z /odpocet/<slug> na /save-the-date/<slug>.
  // Staré (už rozoslané) odkazy presmerujeme natrvalo; /odpocet/admin ostáva.
  async redirects() {
    return [
      { source: "/odpocet/:slug((?!admin$)[^/]+)", destination: "/save-the-date/:slug", permanent: true },
      { source: "/odpocet/:slug((?!admin$)[^/]+)/:rest*", destination: "/save-the-date/:slug/:rest*", permanent: true },
    ];
  },
};

export default nextConfig;
