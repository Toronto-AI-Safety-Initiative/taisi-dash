import "server-only";
import { signInToken } from "@/lib/auth";
import { sendEmail as sendDashEmail } from "@/lib/email";
import { create, expire } from "./airtable";
import { getAccounts, getRoster, type Person } from "./data";
import { F, T } from "./schema";

export async function everyone() {
  const [roster, accounts] = await Promise.all([getRoster(), getAccounts()]);
  // Facilitators first: someone who applied as a fellow and now facilitates
  // signs in as a facilitator.
  const people: Person[] = [...roster.facilitators, ...roster.fellows];
  return { roster, accounts, people };
}

// Links an email to a fellow or facilitator (a sign-up request from someone
// whose email isn't on the roster): adds their Portal Accounts row, so that
// email can sign in, and emails them a sign-in link.
export async function linkAccount(request: Request, { email, person }: { email: string; person: Person }) {
  await create(
    T.accounts,
    [
      {
        [F.accounts.email]: email,
        [F.accounts.role]: person.role === "facilitator" ? "Facilitator" : "Fellow",
        [person.role === "facilitator" ? F.accounts.facilitator : F.accounts.fellow]: [person.id],
      },
    ],
    { typecast: true },
  );
  await expire("accounts");
  const link = `${new URL(request.url).origin}/api/auth/verify?token=${encodeURIComponent(signInToken(email))}`;
  await sendDashEmail(
    email,
    "Sign in to the TAISI portal",
    `Hi ${person.name.split(" ")[0]},\n\nYou can now sign in to the TAISI portal with this email. Open this link to sign in. It works for 15 minutes.\n\n${link}\n\nAfter that, sign in at ${new URL(request.url).origin} with this email whenever you like.`,
  );
}
