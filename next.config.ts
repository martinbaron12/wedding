import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server otváraný z mobilu cez IP Macu v lokálnej sieti — bez toho
  // Next zablokuje dev skripty / HMR a stránka sa nehydratuje.
  allowedDevOrigins: ["10.0.0.40"],
};

export default nextConfig;
