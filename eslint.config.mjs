import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // The site links with plain anchors on purpose: every page is a full page load, so the
    // homepage stage (components/stage) always starts fresh and pages cross-fade with
    // cross-document view transitions.
    files: ["app/(site)/**", "app/global-not-found.tsx", "components/**"],
    rules: { "@next/next/no-html-link-for-pages": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Daily Matrix, copied from its own repository by scripts/sync-matrix.mjs.
    "public/matrix/**",
  ]),
]);

export default eslintConfig;
