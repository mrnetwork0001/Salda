import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  webpack(config) {
    // Privy imports this optional Farcaster/Solana add-on lazily; Salda uses Privy's Ethereum
    // embedded wallet only, so it is left out of the bundle instead of failing to resolve.
    config.resolve.alias = { ...config.resolve.alias, "@farcaster/mini-app-solana": false };
    return config;
  },
};

export default nextConfig;
