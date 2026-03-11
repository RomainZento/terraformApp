import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Mode hybride : On laisse Next.js gérer les API routes normalement.
  images: {
    unoptimized: true,
  }
};

export default nextConfig;
