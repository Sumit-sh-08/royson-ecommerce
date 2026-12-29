import type { NextConfig } from "next";

// Customer-specific and auth endpoints must never be cached by shared caches.
// Account pages are also explicitly excluded from search indexing.
const NO_STORE = [
  { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
  { key: "Pragma", value: "no-cache" },
];
const PRIVATE_NO_INDEX = [
  ...NO_STORE,
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Tree-shake the icon set so only used lucide icons ship (mobile + desktop).
    optimizePackageImports: ["lucide-react"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "cdn.shopify.com" },
    ],
  },
  async headers() {
    return [
      { source: "/account", headers: PRIVATE_NO_INDEX },
      { source: "/account/:path*", headers: PRIVATE_NO_INDEX },
      { source: "/api/account/:path*", headers: PRIVATE_NO_INDEX },
      { source: "/api/auth/:path*", headers: PRIVATE_NO_INDEX },
      { source: "/api/contact", headers: PRIVATE_NO_INDEX },
      { source: "/api/cart", headers: NO_STORE },
      { source: "/contact", headers: NO_STORE },
    ];
  },
};

export default nextConfig;
