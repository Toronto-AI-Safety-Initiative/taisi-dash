import type { NextConfig } from "next";

const DASH = "https://dash.taisi.ca";
// The public curriculum. taisi.ca rewrites /curriculums/* to this app; until
// that rewrite is live, point CURRICULUM_ORIGIN at dash.taisi.ca.
const CURRICULUM = `${process.env.CURRICULUM_ORIGIN ?? "https://taisi.ca"}/curriculums/f26`;

// fellowship.taisi.ca was the F26 fellows portal. It now lives here, under
// /f26, so when that domain points at this project every old address goes
// to its new home.
const fellowship = [{ type: "host" as const, value: "fellowship.taisi.ca" }];
const fromFellowship = [
  ...["technical", "governance"].flatMap((slug) => [
    { source: `/${slug}`, destination: `${CURRICULUM}?track=${slug}` },
    { source: `/curriculum/${slug}`, destination: `${CURRICULUM}?track=${slug}` },
  ]),
  { source: "/curriculum", destination: CURRICULUM },
  { source: "/curriculum/print", destination: `${CURRICULUM}/print` },
  { source: "/confirm", destination: `${DASH}/f26/confirm` },
  { source: "/handbook", destination: `${DASH}/f26/handbook` },
  { source: "/feedback/final", destination: `${DASH}/f26/feedback/final` },
  { source: "/guides/:path*", destination: `${DASH}/f26/guides/:path*` },
  { source: "/admin", destination: `${DASH}/f26/manage` },
  { source: "/", destination: `${DASH}/f26` },
  { source: "/:path*", destination: `${DASH}/` },
].map((r) => ({ ...r, has: fellowship, permanent: false }));

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The facilitation handbook is read from disk at request time, so ship it with the page.
  outputFileTracingIncludes: { "/[code]/handbook": ["./content/**"] },
  // Pages shown on taisi.ca through its rewrite load this app's scripts, styles
  // and fonts from dash.taisi.ca (set ASSET_PREFIX there), so let them.
  assetPrefix: process.env.ASSET_PREFIX || undefined,
  async headers() {
    return [{ source: "/_next/static/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] }];
  },
  async redirects() {
    return [
      ...fromFellowship,
      // The admin pages used to be /fellowships/<code>.
      { source: "/fellowships/:code/curriculum", destination: "/:code/readings", permanent: false },
      { source: "/fellowships/:code/:path*", destination: "/:code/:path*", permanent: false },
      // Old per-track curriculum links.
      ...["technical", "governance"].flatMap((slug) => [
        { source: `/f26/${slug}`, destination: `${CURRICULUM}?track=${slug}`, permanent: false },
        { source: `/f26/curriculum/${slug}`, destination: `${CURRICULUM}?track=${slug}`, permanent: false },
      ]),
      { source: "/f26/curriculum", destination: CURRICULUM, permanent: false },
      { source: "/f26/curriculum/print", destination: `${CURRICULUM}/print`, permanent: false },
    ];
  },
};

export default nextConfig;
