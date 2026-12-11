import { NextResponse, type NextRequest } from "next/server";

// /f26 (any intro term) is one address with two pages: admins get the
// fellowship admin view (src/app/(dash)/[code]/page.tsx); fellows and
// facilitators get their cohort's page (src/app/(fp)/[code]/me). Admins also
// get the cohort page when they open a cohort (?cohort=) or are previewing
// the portal as a fellow or facilitator.
//
// The cookie is only decoded here, not verified: both pages check the
// session themselves, so a forged cookie gets nothing.

const TERM = /^\/([sf]\d{2})\/?$/i;

function cookieRole(req: NextRequest): string | null {
  const token = req.cookies.get("taisi_portal")?.value;
  const body = token?.split(".")[0];
  if (!body) return null;
  try {
    const data = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/")));
    return data?.k === "session" && typeof data.role === "string" ? data.role : null;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  // Program codes are lowercase in addresses: /F26 -> /f26.
  const upper = /^\/([SF]\d{2})(\/.*)?$/.exec(pathname);
  if (upper) {
    const url = req.nextUrl.clone();
    url.pathname = `/${upper[1].toLowerCase()}${upper[2] ?? ""}`;
    return NextResponse.redirect(url);
  }

  const m = TERM.exec(pathname);
  if (!m) return NextResponse.next();
  const admin = cookieRole(req) === "admin";
  const previewing = !!req.cookies.get("taisi_portal_preview")?.value;
  if (admin && !searchParams.has("cohort") && !previewing) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = `/${m[1].toLowerCase()}/me`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!api|_next|assets|site|favicon|apple-touch-icon).*)"] };
