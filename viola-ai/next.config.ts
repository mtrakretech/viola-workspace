import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep production rebuilds from replacing the running development server's files.
  distDir: process.env.VIOLA_AI_DIST_DIR || (process.env.NODE_ENV === 'development' ? '.next-dev' : '.next'),
  // pdfjs-dist must stay external so its worker file (pdf.worker.mjs) resolves from node_modules at runtime.
  serverExternalPackages: ['@napi-rs/canvas', 'tesseract.js', 'pdfkit', 'pdfjs-dist'],
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ],
    }];
  },
  experimental: {
    // ponytail: One build worker fits shared hosting; increase when isolated build resources permit.
    cpus: 1,
    optimizePackageImports: ['lucide-react'],
  },
};

export default nextConfig;
