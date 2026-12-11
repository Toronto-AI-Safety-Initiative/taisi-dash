"use client";

import { useState } from "react";

export function SignInForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [devLink, setDevLink] = useState<string>();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError("");
    const res = await fetch("/api/auth/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; devLink?: string };
    if (!res.ok) {
      setError(data.error || "Something went wrong. Try again.");
      setState("idle");
      return;
    }
    setDevLink(data.devLink);
    setState("sent");
  }

  if (state === "sent") {
    return (
      <div className="sent">
        <h2>Check your email</h2>
        <p className="lead">
          If <b style={{ fontWeight: 500 }}>{email}</b> has a portal account, a sign-in link is on its way. It works for 15 minutes.
        </p>
        {devLink && (
          <p className="notice dev">
            Local server, so no email was sent. <a href={devLink}>Open the sign-in link</a>
          </p>
        )}
        <p className="fine">
          <button className="link-btn" onClick={() => setState("idle")}>Use a different email</button>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      {error && <p className="notice warn">{error}</p>}
      <button className="btn btn-solid" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Email me a sign-in link"}</button>
    </form>
  );
}
