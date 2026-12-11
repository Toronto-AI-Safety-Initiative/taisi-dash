import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

// Sessions and sign-in links are HMAC-signed tokens (no session store).
// Two kinds of account: admin, for the emails in ADMIN_EMAILS (default
// admin@taisi.ca), and member, for anyone on an intro fellowship's roster as
// a fellow or facilitator (src/lib/people.ts). The team roster with exec/ops
// roles comes later.

export const COOKIE = "taisi_portal";
const SESSION_DAYS = 30;
const LINK_MINUTES = 15;

export type Role = "admin" | "member";
export type Viewer = { email: string; role: Role };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return s;
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();
const mac = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

export function sign(payload: Record<string, unknown>): string {
  const body = b64(JSON.stringify(payload));
  return `${body}.${mac(body)}`;
}

export function verify<T extends Record<string, unknown>>(token: string | undefined): T | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(mac(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(unb64(body)) as T & { exp?: number };
    if (typeof data.exp === "number" && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "admin@taisi.ca")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const isAdminEmail = (email: string) => adminEmails().includes(email.trim().toLowerCase());

export async function roleFor(email: string): Promise<Role | null> {
  if (isAdminEmail(email)) return "admin";
  const { isMember } = await import("./people");
  return (await isMember(email)) ? "member" : null;
}

export function signInToken(email: string): string {
  return sign({ k: "link", email: email.toLowerCase(), exp: Date.now() + LINK_MINUTES * 60_000 });
}

export function sessionToken(email: string, role: Role): string {
  return sign({ k: "session", email, role, exp: Date.now() + SESSION_DAYS * 86_400_000 });
}

export const sessionCookie = {
  name: COOKIE,
  options: {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  },
};

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const jar = await cookies();
  const data = verify<{ k: string; email: string; role: Role }>(jar.get(COOKIE)?.value);
  if (!data || data.k !== "session") return null;
  // An email removed from ADMIN_EMAILS, or from every roster, loses access at once.
  if ((await roleFor(data.email)) !== data.role) return null;
  return { email: data.email, role: data.role };
});

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  return viewer;
}

export async function requireAdmin(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.role !== "admin") redirect("/");
  return viewer;
}
