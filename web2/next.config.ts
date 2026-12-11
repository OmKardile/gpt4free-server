import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow any host header from the sandbox gateway, and 127.0.0.1 so the
  // dev-server HMR WebSocket doesn't get blocked when accessed via IP.
  allowedDevOrigins: ['127.0.0.1', 'localhost', '0.0.0.0'],
  // Produce a self-contained server bundle (.next/standalone/server.js) so the
  // deployed package doesn't need to ship the full 200M+ next runtime.
  output: 'standalone',
};

export default nextConfig;
