import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";

/** O navegador só fala com o próprio site: nem um erro nosso mandaria o contrato para outro lugar. */
const contentSecurityPolicy = [
  "default-src 'self'",
  // O Next coloca scripts na página estática. No desenvolvimento, o React também usa eval.
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
  // A raiz é esta pasta, mesmo que exista outro package-lock.json acima dela.
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
