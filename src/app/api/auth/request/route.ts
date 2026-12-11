import { NextResponse } from "next/server";
import { roleFor, signInToken } from "@/lib/auth";
import { emailIsLive, sendEmail } from "@/lib/email";

// Emails a sign-in link. The reply is the same whether or not the address has
// an account, so the form can't be used to find out who does.
export async function POST(req: Request) {
  const { email } = (await req.json().catch(() => ({}))) as { email?: string };
  const address = String(email ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
    return NextResponse.json({ error: "Enter an email address." }, { status: 400 });
  }

  let devLink: string | undefined;
  if (await roleFor(address)) {
    const origin = new URL(req.url).origin;
    const link = `${origin}/api/auth/verify?token=${encodeURIComponent(signInToken(address))}`;
    try {
      await sendEmail(
        address,
        "Sign in to the TAISI portal",
        `Open this link to sign in to ${new URL(req.url).host}. It works for 15 minutes.\n\n${link}\n\nIf you didn't ask to sign in, you can ignore this email.`,
      );
    } catch {
      return NextResponse.json({ error: "Sign-in email isn't working right now. Tell Yosya." }, { status: 503 });
    }
    if (!emailIsLive() && process.env.PORTAL_DEV_LINKS === "1") devLink = link;
  }
  return NextResponse.json({ ok: true, devLink });
}
