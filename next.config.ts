import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  experimental: {
    // Use the stable TypeScript compiler API alongside the webpack release build.
    useTypeScriptCli: false,
  },
};

export default nextConfig;
