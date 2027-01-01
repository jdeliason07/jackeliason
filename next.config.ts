import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { warnAboutPlaceholders } from "./lib/placeholders";

/**
 * Daily Matrix (public/matrix) is a page of its own, built by scripts/sync-matrix.mjs. Its policy
 * lets its code send requests only to this site. Google Fonts and pictures people add by address load too.
 */
const matrixHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self'",
      "connect-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

const nextConfig: NextConfig = {
  // Every page is generated at build time, so content/ is never read at
  // runtime. Keep it (and any drafts in it) out of the deployed server bundle.
  outputFileTracingExcludes: {
    "/**": ["./content/**/*"],
  },
  async rewrites() {
    return { beforeFiles: [{ source: "/matrix", destination: "/matrix/index.html" }], afterFiles: [], fallback: [] };
  },
  async headers() {
    return [
      { source: "/matrix", headers: matrixHeaders },
      { source: "/matrix/:path*", headers: matrixHeaders },
    ];
  },
  experimental: {
    // The root layout lives in app/(site), so unmatched addresses need a 404 of their own:
    // app/global-not-found.tsx.
    globalNotFound: true,
  },
};

export default function config(phase: string): NextConfig {
  // Print once per build, in the main process only.
  if (phase === PHASE_PRODUCTION_BUILD && !process.env.PLACEHOLDER_WARNING_SHOWN) {
    process.env.PLACEHOLDER_WARNING_SHOWN = "1";
    warnAboutPlaceholders();
  }
  return nextConfig;
}
