import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Current IKHLAS site hosts the real campus, faculty and logo images.
    // Swap to local /public assets once the client hands over originals.
    remotePatterns: [{ protocol: "https", hostname: "ikhlasedu.com" }],
  },
};

export default nextConfig;
