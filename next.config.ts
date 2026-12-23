import type { NextConfig } from "next";

// Origins allowed to embed /embed/* pages in an iframe. Keep this aligned
// with the Squarespace parent site and any preview hosts you use.
const EMBED_FRAME_ANCESTORS = [
  "'self'",
  "https://dillardmill.com",
  "https://*.dillardmill.com",
  "https://*.squarespace.com",
  "https://*.squarespace-cdn.com",
].join(" ");

const nextConfig: NextConfig = {
  // Photos are served from /public. When owner uploads move to Vercel Blob,
  // add its hostname to images.remotePatterns.
  async redirects() {
    return [
      { source: "/cottage", destination: "/cozycottage", permanent: true },
      { source: "/cozy-cottage", destination: "/cozycottage", permanent: true },
      {
        source: "/original-airstream",
        destination: "/airstream",
        permanent: true,
      },
      { source: "/the-sebastian", destination: "/sebastian", permanent: true },
      { source: "/rates", destination: "/booking-request", permanent: true },
      { source: "/wedding", destination: "/weddings", permanent: true },
      { source: "/our-place", destination: "/things-to-do", permanent: true },
      { source: "/local-attractions", destination: "/things-to-do", permanent: true },
      { source: "/the-area", destination: "/things-to-do", permanent: true },
      { source: "/the-area/floating-outfitters", destination: "/floating", permanent: true },
      { source: "/home", destination: "/", permanent: true },
      { source: "/home-maple", destination: "/", permanent: true },
      { source: "/accommodations", destination: "/lodging", permanent: true },
      { source: "/pine-valley-gear", destination: "/gear", permanent: true },
      // Older forms and bookmarked searches still carry a party or dates. The
      // stay pages and Lodging keep those details themselves (venue.js).
      ...["checkIn", "checkOut", "guests", "pets", "unit"].map((key) => ({
        source: "/booking-request",
        destination: "/inquire",
        has: [{ type: "query" as const, key }],
        permanent: false,
      })),
      {
        source: "/lodging",
        destination: "/availability",
        has: [{ type: "query" as const, key: "unit" }],
        permanent: false,
      },
      {
        source: "/units/cozy-cottage",
        destination: "/cozycottage",
        permanent: true,
      },
      {
        source: "/units/original-airstream",
        destination: "/airstream",
        permanent: true,
      },
      {
        source: "/units/the-sebastian",
        destination: "/sebastian",
        permanent: true,
      },
      {
        source: "/units/book-the-farm",
        destination: "/book-the-farm",
        permanent: true,
      },
      {
        source: "/units/:slug",
        destination: "/lodging/:slug",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/embed/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${EMBED_FRAME_ANCESTORS}`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
