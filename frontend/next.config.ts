import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev only: a second local address, so a test account can sign in next to the admin one
  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
