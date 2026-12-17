import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Next 16 only allows quality 75 by default; posts and the homepage request 100.
    qualities: [75, 100],
  },
  async headers() {
    return [
      {
        // Interactive figures (public/*-figs/) are iframed into posts. Keep them
        // out of search results, but let Google index their content as part of
        // the embedding post (indexifembedded). Don't Disallow these in
        // robots.txt: Google would then be unable to fetch them at all.
        source: "/:figs([a-z0-9-]+-figs)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, indexifembedded" }],
      },
    ];
  },
};

export default nextConfig;
