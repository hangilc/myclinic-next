/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Emit a self-contained production server (.next/standalone) for the Docker image.
  output: "standalone",
  serverExternalPackages: ["mysql2"],
};

export default nextConfig;
