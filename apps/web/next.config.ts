import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["c443-184-22-189-31.ngrok-free.app"],
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:1337/api/:path*",
      },
      {
        source: "/uploads/:path*",
        destination: "http://localhost:1337/uploads/:path*",
      },
    ];
  },
  transpilePackages: ["@stock-management/api-client", "@stock-management/types"],
};

export default nextConfig;
