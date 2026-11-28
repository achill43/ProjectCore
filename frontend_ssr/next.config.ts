import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emits .next/standalone with a minimal server.js and only the node_modules
  // it needs, so the Docker image does not have to ship the full dependencies.
  output: "standalone",
};

export default nextConfig;
