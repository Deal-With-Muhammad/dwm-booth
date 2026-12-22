import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The designs used to have a page of their own; now they are the front page.
  redirects: async () => [{ source: "/templates", destination: "/", permanent: true }],
  // Phones on the local network open the dev server by LAN IP, which Next
  // treats as a cross-origin dev request unless it is allowed here.
  allowedDevOrigins: ["*.local", "192.168.*.*", "10.*.*.*", "172.*.*.*"],
};

export default nextConfig;
