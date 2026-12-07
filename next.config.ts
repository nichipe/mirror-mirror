import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Le pagine già visitate restano in cache nel browser per 60 s: tornare su una scheda
    // (Oggi, Armadio, Outfit…) è immediato. Le modifiche ai dati le invalidano comunque.
    staleTimes: { dynamic: 60 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
