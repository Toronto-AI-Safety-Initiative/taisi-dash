import type { NextConfig } from "next";

const DASH = "https://dash.taisi.ca";

// fellowship.taisi.ca was the F26 fellows portal. It now lives here, under
// /f26, so when that domain points at this project every old address goes
// to its new home.
const fellowship = [{ type: "host" as const, value: "fellowship.taisi.ca" }];
const fromFellowship = [
  ...["technical", "governance"].flatMap((slug) => [
    { source: `/${slug}`, destination: `${DASH}/f26/curriculum?track=${slug}` },
    { source: `/curriculum/${slug}`, destination: `${DASH}/f26/curriculum?track=${slug}` },
  ]),
  { source: "/curriculum", destination: `${DASH}/f26/curriculum` },
  { source: "/curriculum/print", destination: `${DASH}/f26/curriculum/print` },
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
  async redirects() {
    return [
      ...fromFellowship,
      // The admin pages used to be /fellowships/<code>.
      { source: "/fellowships/:code/curriculum", destination: "/:code/readings", permanent: false },
      { source: "/fellowships/:code/:path*", destination: "/:code/:path*", permanent: false },
      // Old per-track curriculum links.
      ...["technical", "governance"].flatMap((slug) => [
        { source: `/f26/${slug}`, destination: `/f26/curriculum?track=${slug}`, permanent: false },
        { source: `/f26/curriculum/${slug}`, destination: `/f26/curriculum?track=${slug}`, permanent: false },
      ]),
    ];
  },
};

export default nextConfig;
