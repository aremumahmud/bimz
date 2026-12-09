import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { ALL_STAGES, NAME_STATUSES } from "@/lib/buildRequestStatus";

export const runtime = "nodejs";

/* Staff: move a custom-wig estimate request through its stages, decide the
   proposed name, and leave a short note the client sees in My Bimz. */
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const b = (await req.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    nameStatus?: string;
    approvedName?: string;
    clientNote?: string;
  };
  if (!b.id) return NextResponse.json({ error: "Missing request id." }, { status: 400 });
  if (b.status && !(ALL_STAGES as readonly string[]).includes(b.status)) return NextResponse.json({ error: "Unknown status." }, { status: 400 });
  if (b.nameStatus && !(NAME_STATUSES as readonly string[]).includes(b.nameStatus)) return NextResponse.json({ error: "Unknown name status." }, { status: 400 });

  const db = createAdminClient();
  const { data: row } = await db.from("form_submissions").select("id, type, data").eq("id", b.id).maybeSingle();
  if (!row || row.type !== "builder_request") return NextResponse.json({ error: "Request not found." }, { status: 404 });

  if (b.status === "quote_sent" && !(row.data as Record<string, unknown>)?.quote) return NextResponse.json({ error: "Send the quote from the request page." }, { status: 409 });
  if (b.status === "invoiced" && !(row.data as Record<string, unknown>)?.invoice) return NextResponse.json({ error: "Create the invoice from the request page." }, { status: 409 });
  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : undefined);
  const prev = (row.data ?? {}) as Record<string, unknown>;
  const next: Record<string, unknown> = { ...prev, statusUpdatedAt: new Date().toISOString(), statusUpdatedBy: staff.email };
  if (b.status) next.status = b.status;
  if (b.nameStatus && prev.proposedName) next.proposedNameStatus = b.nameStatus;
  if (b.approvedName !== undefined) next.approvedName = clean(b.approvedName, 60) || null;
  if (b.clientNote !== undefined) next.clientNote = clean(b.clientNote, 500) || null;

  const { error } = await db.from("form_submissions").update({ data: next }).eq("id", b.id);
  if (error) return NextResponse.json({ error: "Couldn't save." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
