import type { NextConfig } from "next";

import { MAX_UPLOAD_MB } from "./lib/upload-limits";

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    serverActions: {
      // Images are uploaded through server actions (default 1 MB); one
      // image plus the form fields must fit.
      bodySizeLimit: `${MAX_UPLOAD_MB + 1}mb`,
    },
  },
  images: {
    // Serve every image as the original file, with no resizing or compression.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
    ],
  },
};

export default nextConfig;
