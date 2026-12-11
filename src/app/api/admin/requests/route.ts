import { NextResponse } from "next/server";
import { fail, withViewer } from "@/fp/lib/api";
import { isRecordId, update } from "@/fp/lib/airtable";
import { everyone, linkAccount } from "@/fp/lib/accounts";
import { F, T } from "@/fp/lib/schema";

// Answers a sign-up request. Linking it to a fellow or facilitator emails
// that address a sign-in link for them; dismissing just clears it.
export const POST = withViewer(
  async (_viewer, body, request) => {
    if (!isRecordId(body.id) || typeof body.email !== "string") return fail(400, "Unknown request.");
    if (body.dismiss === true) {
      await update(T.signupRequests, [{ id: body.id, fields: { [F.signupRequests.status]: "Dismissed" } }], { typecast: true });
      return NextResponse.json({ ok: true });
    }

    const { accounts, people } = await everyone();
    const person = people.find((p) => p.id === body.person);
    if (!person) return fail(404, "Pick who this is.");
    const email = body.email.trim().toLowerCase();
    const owner = accounts.find((a) => a.role === person.role && a.personId === person.id);
    if (owner) return fail(409, `${person.name} already has an account, under ${owner.email}.`);
    if (accounts.some((a) => a.email === email)) return fail(409, `${email} already has an account.`);

    try {
      await linkAccount(request, { email, person });
    } catch {
      return fail(503, "The account was added, but the sign-in email couldn't be sent. They can sign in from the portal with that email.");
    }
    await update(
      T.signupRequests,
      [
        {
          id: body.id,
          fields: {
            [F.signupRequests.status]: "Linked",
            [person.role === "fellow" ? F.signupRequests.fellow : F.signupRequests.facilitator]: [person.id],
          },
        },
      ],
      { typecast: true },
    );
    return NextResponse.json({ ok: true });
  },
  { role: "admin" },
);
