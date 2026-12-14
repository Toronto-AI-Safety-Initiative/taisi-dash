import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { addDraft, moveDraft, setUpCalendar, syncLuma } from "@/lib/calendar";

// POST { action: "setup" } creates the Calendar table in the TAISI Calendar base.
// POST { action: "sync" } pulls Luma events into it.
// POST { action: "move", id, day } puts a draft on a day (YYYY-MM-DD), or back on the drawing board (day null).
// POST { action: "add-draft", name, kind } adds an undated draft to the drawing board.
export async function POST(req: Request) {
  const viewer = await getViewer();
  if (viewer?.role !== "admin") return NextResponse.json({ error: "Sign in as an admin." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { action?: string; id?: string; day?: string | null; name?: string; kind?: string };
  const { action } = body;
  try {
    if (action === "setup") return NextResponse.json({ ok: true, tableId: await setUpCalendar() });
    if (action === "sync") return NextResponse.json({ ok: true, ...(await syncLuma()) });
    if (action === "move" && body.id) return (await moveDraft(body.id, body.day || null), NextResponse.json({ ok: true }));
    if (action === "add-draft") return (await addDraft(body.name ?? "", body.kind ?? ""), NextResponse.json({ ok: true }));
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
