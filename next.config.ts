import type { NextConfig } from "next";

// Read at runtime, so the serverless trace misses them unless they are listed.
// @electric-sql/pglite@0.3 loads dist/pglite.wasm and dist/pglite.data from
// beside dist/index.cjs. The dist glob includes those files and the extension bundles.
// Next matches this key with picomatch `{ contains: true }`, so "*" covers every route.
const serverlessAssets = [
  "./migrations/**/*",
  "./data/board-990s/**/*",
  "./node_modules/@electric-sql/pglite/dist/**/*",
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "*": serverlessAssets,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  poweredByHeader: false,
};

export default nextConfig;
