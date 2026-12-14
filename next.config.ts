import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is static (the app talks to the API from the browser), so the site is plain files
  // in ./out, served by Cloudflare Workers Static Assets. See wrangler.jsonc.
  output: "export",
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
