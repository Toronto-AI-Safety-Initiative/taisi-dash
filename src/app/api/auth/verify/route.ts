import { NextResponse } from "next/server";
import { roleFor, sessionCookie, sessionToken, verify } from "@/lib/auth";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const data = verify<{ k: string; email: string }>(url.searchParams.get("token") ?? undefined);
  const role = data?.k === "link" ? await roleFor(data.email) : null;
  if (!data || !role) return NextResponse.redirect(new URL("/login?expired=1", url.origin));

  const res = NextResponse.redirect(new URL("/", url.origin));
  res.cookies.set(sessionCookie.name, sessionToken(data.email, role), sessionCookie.options);
  return res;
}
