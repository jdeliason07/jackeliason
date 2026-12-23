import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { warnAboutPlaceholders } from "./lib/placeholders";

const nextConfig: NextConfig = {
  // Every page is generated at build time, so content/ is never read at
  // runtime. Keep it (and any drafts in it) out of the deployed server bundle.
  outputFileTracingExcludes: {
    "/**": ["./content/**/*"],
  },
  experimental: {
    // The root layout lives in app/(site), so unmatched addresses need a 404 of their own:
    // app/global-not-found.tsx.
    globalNotFound: true,
  },
  async redirects() {
    return [
      // The essays are the homepage now.
      { source: "/essays", destination: "/", permanent: false },
    ];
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
