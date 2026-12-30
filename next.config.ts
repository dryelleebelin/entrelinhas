import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // A raiz é esta pasta, mesmo que exista outro package-lock.json acima dela.
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
