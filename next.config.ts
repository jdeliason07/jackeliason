import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { warnAboutPlaceholders } from "./lib/placeholders";

/**
 * The planning session (public/plan) is a page of its own. Its policy lets it load from and talk to
 * this site only, so what people write there has nowhere else to go.
 */
const planHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "media-src 'self' blob:",
      "object-src 'none'",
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
    return { beforeFiles: [{ source: "/plan", destination: "/plan/index.html" }], afterFiles: [], fallback: [] };
  },
  async redirects() {
    // Where the session first lived.
    return [{ source: "/matrix/:path*", destination: "/plan", permanent: false }];
  },
  async headers() {
    return [
      { source: "/plan", headers: planHeaders },
      { source: "/plan/:path*", headers: planHeaders },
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
