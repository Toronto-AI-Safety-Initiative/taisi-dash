import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  if (await getViewer()) redirect("/");
  const { expired } = await searchParams;
  return (
    <div className="auth">
      <div className="auth-card">
        <img className="mark" src="/assets/mark-watercolor.svg" alt="" />
        <h1>TAISI Portal</h1>
        {expired && <p className="notice warn" style={{ marginTop: 18 }}>That sign-in link has expired or was already replaced. Ask for a new one.</p>}
        <SignInForm />
      </div>
    </div>
  );
}
