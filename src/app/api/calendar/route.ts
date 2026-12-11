import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { setUpCalendar, syncLuma } from "@/lib/calendar";

// POST { action: "setup" } creates the Calendar table in the TAISI Calendar base.
// POST { action: "sync" } pulls Luma events into it.
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (viewer?.role !== "admin") return NextResponse.json({ error: "Sign in as an admin." }, { status: 401 });
  const { action } = (await req.json().catch(() => ({}))) as { action?: string };
  try {
    if (action === "setup") return NextResponse.json({ ok: true, tableId: await setUpCalendar() });
    if (action === "sync") return NextResponse.json({ ok: true, ...(await syncLuma()) });
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
