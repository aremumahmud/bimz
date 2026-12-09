import { NextResponse } from "next/server";
import { getStaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { createCustomDraftOrder, type CustomLine } from "@/lib/shopify/draftOrders";
import { sendEmail } from "@/lib/email/resend";
import { emailShell } from "@/lib/email/template";
import { getReadiness } from "@/lib/server/medicalGate";

export const runtime = "nodejs";

// Admin creates an order: a Shopify draft order (invoice to pay) + an account
// invite, emailed to the customer. Creates the journey so it's tracked.
export async function POST(req: Request) {
  const staff = await getStaffUser();
  if (!staff) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as {
    email?: string;
    name?: string;
    note?: string;
    isMedical?: boolean;
    lines?: { title?: string; price?: number; quantity?: number; variantId?: string }[];
  };
  const email = b.email?.trim().toLowerCase();
  const lines: CustomLine[] = (b.lines ?? [])
    .map((l) => {
      const quantity = Math.max(1, Math.floor(Number(l.quantity) || 1));
      // Catalogue pick: a real Shopify variant (Shopify sets the price).
      if (l.variantId) return { variantId: l.variantId, price: Number(l.price) || 0, title: l.title?.trim(), quantity };
      // Manual/custom line: needs a title and a positive price.
      if (l.title?.trim() && Number(l.price) > 0) return { title: l.title.trim(), price: Number(l.price), quantity };
      return null;
    })
    .filter(Boolean) as CustomLine[];
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: "Valid customer email required" }, { status: 400 });
  if (!lines.length) return NextResponse.json({ error: "Add at least one line item with a price" }, { status: 400 });

  const db = createAdminClient();
  try {
    // Ensure a Bimz account exists (invite if new); link the journey to the user.
    let userId: string | null = null;
    let inviteLink: string | null = null;
    const { data: gen, error: genErr } = await db.auth.admin.generateLink({ type: "invite", email });
    if (!genErr && gen?.user) {
      userId = gen.user.id;
      inviteLink = gen.properties?.action_link ?? null;
    } else {
      const { data: list } = await db.auth.admin.listUsers();
      userId = list?.users.find((u) => u.email?.toLowerCase() === email)?.id ?? null;
    }

    // §12 medical gate (server-side): a medical order can't be invoiced until the
    // customer's intake + consent are complete.
    if (b.isMedical) {
      const r = await getReadiness(userId);
      if (!r.ready) return NextResponse.json({ error: `Medical prerequisites incomplete for this customer: missing ${r.missing.join(", ")}.` }, { status: 409 });
    }

    const draft = await createCustomDraftOrder({ email, lines, note: b.note });

    const total = lines.reduce((n, l) => n + (l.price ?? 0) * (l.quantity ?? 1), 0);
    await db.from("order_journeys").insert({
      user_id: userId,
      shopify_draft_order_id: draft.id.split("/").pop(),
      shopify_order_name: draft.name,
      final_price: total,
      price_source: "consultant_adjusted",
      stage: "payment",
      fulfilment_status: "confirmed",
    });

    await sendEmail({
      to: email,
      subject: "Your Bimz Hair order is ready",
      html: emailShell(
        `Hi ${b.name?.split(" ")[0] ?? "there"},`,
        `<p>We've prepared your order. You can review and pay securely here:</p>
         <p><a href="${draft.invoiceUrl}" style="display:inline-block;background:#1B0E17;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">Review &amp; pay</a></p>
         ${inviteLink ? `<p style="margin-top:18px">While you're here, set up your Bimz account to track your order and consultations:</p><p><a href="${inviteLink}" style="color:#4A1F30">Create my account</a></p>` : ""}
         <p style="font-size:13px;color:#9a93a3">Questions? Just reply, or call +1 (832) 359-9658.</p>`,
      ),
    });

    return NextResponse.json({ ok: true, invoiceUrl: draft.invoiceUrl, name: draft.name, invited: !!inviteLink });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 });
  }
}
