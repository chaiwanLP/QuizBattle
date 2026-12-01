import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // Every page in this app is session-gated and fetches its data on the
    // client after mount, so instant-navigation validation cannot verify them
    // and would only report "dropped from rendering" noise in development.
    // Validate only segments that explicitly opt in with `export const instant`.
    instantInsights: {
      validationLevel: "manual-warning",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
