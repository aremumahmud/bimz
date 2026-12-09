import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { importSubscribers, type ImportRow } from "@/lib/newsletter";

export const runtime = "nodejs";
export const maxDuration = 120;

/* Staff: add contacts from a CSV/Excel file (parsed in the browser) to the
   Bimz Insider list. Staff must confirm the contacts agreed to hear from Bimz.
   Anyone who previously unsubscribed is never re-added. */
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { rows?: ImportRow[]; consent?: boolean };
  if (b.consent !== true) return NextResponse.json({ error: "Please confirm these contacts agreed to receive emails from Bimz." }, { status: 400 });
  const rows = Array.isArray(b.rows) ? b.rows.slice(0, 20000) : [];
  if (!rows.length) return NextResponse.json({ error: "No contacts to import." }, { status: 400 });
  const result = await importSubscribers(rows, "import");
  return NextResponse.json({ ok: true, ...result });
}
