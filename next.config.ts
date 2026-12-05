import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output is used by the local Docker image. Vercel builds the
  // regular Next.js output, so the flag is only enabled in the Docker build.
  ...(process.env.BUILD_STANDALONE === "true"
    ? { output: "standalone" as const }
    : {}),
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
