import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pure static output: every page is prerendered to HTML and the model runs in the
  // browser, so there is no server to deploy, cold-start or pay for.
  output: "export",
  images: { unoptimized: true },
  // the scaffold's agent-instruction files aren't wanted in this repo
  agentRules: false,
};

export default nextConfig;
