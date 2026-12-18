import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hides the floating "N" dev-tools badge that `next dev` draws in the
  // corner. It only ever appears in development — production builds never
  // include it — so this just keeps it from sitting over the page locally.
  // Build and runtime errors still surface in the full-screen overlay.
  devIndicators: false,
  // Lets a phone on the same Wi-Fi open the dev server by its network
  // address (http://192.168.x.x:3733). Without it Next.js blocks the page's
  // dev scripts for any host but localhost, so the page shows but no button
  // works. Development only: production builds ignore it.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  experimental: {
    // Server Actions default to a 1MB request body limit — too small for
    // real photo uploads (createOrder in app/order/[slug]/actions.ts takes
    // up to 3 photos, each allowed up to MAX_PHOTO_SIZE_MB in lib/types.ts).
    // 30mb comfortably covers 3 photos at that per-photo limit plus the
    // rest of the form fields.
    serverActions: {
      bodySizeLimit: "30mb",
    },
  },
  async headers() {
    return [
      {
        // Browser hardening for every page. When several entries match a
        // path, a later one wins for the same header — so the stricter
        // Referrer-Policy below overrides this one where it applies.
        source: "/:path*",
        headers: [
          // Only our own pages may frame our pages. Not DENY: the site frames
          // itself in three places (the customize preview, the dashboard's
          // "What guests see" phone, the homepage invite previews).
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          // Same rule for older browsers that don't read frame-ancestors.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      {
        // These URLs carry secrets (the dashboard token, the order token), so
        // links out of them tell other sites nothing at all. "same-origin",
        // not "no-referrer": with no-referrer, browsers send `Origin: null` on
        // the page's own form posts, and Next.js rejects every Server Action
        // whose origin it can't match to this site ("Invalid Server Actions
        // request"), which broke ordering, paying and the dashboard's actions.
        source: "/dashboard/:path*",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
      {
        source: "/order/:path*",
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      },
      {
        // The customize page (and its preview iframe + confirmation page)
        // holds live, per-session form state — a browser's back-forward
        // cache (bfcache) can otherwise freeze and later restore a whole
        // prior instance of this page verbatim on Back navigation,
        // including whatever it was showing at the moment the customer
        // navigated away. Cache-Control: no-store is the standard way to
        // opt a page out of bfcache in Chromium/WebKit browsers, so every
        // visit — including via Back — is guaranteed a genuinely fresh
        // load instead of a frozen one.
        source: "/order/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
