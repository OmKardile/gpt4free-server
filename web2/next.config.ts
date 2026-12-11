import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow any host header from the sandbox gateway, and 127.0.0.1 so the
  // dev-server HMR WebSocket doesn't get blocked when accessed via IP.
  allowedDevOrigins: ['127.0.0.1', 'localhost', '0.0.0.0'],
};

export default nextConfig;
