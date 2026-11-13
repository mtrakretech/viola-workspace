import type { NextConfig } from "next";

/**
 * Shared hosts sit behind a proxy, so HSTS and the edge-level headers come
 * from the platform. These are the in-app equivalents: correct defaults that
 * cost nothing and close the obvious gaps.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  ...(process.env.WORKSPACE_SESSION_URL ? [{ key: "Content-Security-Policy", value: "frame-ancestors 'self' http://localhost:3000 http://127.0.0.1:3000" }] : [{ key: "X-Frame-Options", value: "SAMEORIGIN" }]),
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
];

const nextConfig: NextConfig = {
  basePath: process.env.NEXT_PUBLIC_BIO_BASE_PATH || "",
  // Do not advertise the framework.
  poweredByHeader: false,

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Uploaded media is untrusted input: never let a browser sniff it,
        // and sandbox it so an SVG cannot reach the page it is embedded in.
        source: "/uploads/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
      {
        // The admin area should never be indexed or embedded elsewhere.
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          ...(!process.env.WORKSPACE_SESSION_URL ? [{ key: "X-Frame-Options", value: "DENY" }] : []),
        ],
      },
    ];
  },
};

export default nextConfig;
