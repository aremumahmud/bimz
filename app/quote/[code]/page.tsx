import { createAdminClient } from "@/lib/supabase/admin";
import { isExpired, money, verifyQuoteCode, withHistory, type Quote } from "@/lib/buildQuote";
import { nameLine } from "@/lib/buildRequestStatus";
import { stripTags } from "@/lib/text";
import V5Frame from "@/components/v5/V5Frame";
import QuoteRespond from "@/components/QuoteRespond";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your quote — Bimz Hair", robots: { index: false, follow: false } };

/* The client's private quote page (link from the quote email): their design,
   the price and terms, and accept / decline / ask a question. */

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "long", day: "numeric", year: "numeric" });

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <V5Frame>
      <div className="wrap prep-wrap">
        <div className="prep-card">
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
      </div>
    </V5Frame>
  );
}

export default async function QuotePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const ref = verifyQuoteCode(code);
  if (!ref) return <Notice title="We couldn't find that quote" text="This link isn't valid. Please use the link in your latest email from Bimz, or call +1 (832) 359-9658." />;

  const db = createAdminClient();
  const { data: row } = await db.from("form_submissions").select("id, type, client_name, data").eq("id", ref.id).maybeSingle();
  const d = (row?.data ?? {}) as Record<string, unknown>;
  const q = d.quote as Quote | undefined;
  if (!row || row.type !== "builder_request" || !q) return <Notice title="We couldn't find that quote" text="This link isn't valid. Please use the link in your latest email from Bimz, or call +1 (832) 359-9658." />;
  if (q.version !== ref.version) return <Notice title="This quote has been updated" text="We've sent you a newer quote — please open the link in your most recent email from Bimz." />;

  // First view: let the team know the client has seen it.
  if (!q.viewedAt && !q.response) {
    const now = new Date().toISOString();
    await db.from("form_submissions").update({ data: { ...d, quote: { ...q, viewedAt: now }, history: withHistory(d, { by: "Client", event: "Client opened the quote" }) } }).eq("id", row.id);
  }

  const contact = (d.contact ?? {}) as { name?: string };
  const first = stripTags(contact.name || row.client_name || "").split(" ")[0] || "there";
  const design = Array.isArray(d.design) ? (d.design as { label: string; value: string; chosen?: boolean }[]).filter((r) => r.chosen !== false) : [];
  const wig = nameLine(d.proposedName as string | null, d.proposedNameStatus as string | null, d.approvedName as string | null);
  const expired = isExpired(q);
  const state: "open" | "accepted" | "declined" | "expired" | "closed" =
    q.response === "accepted" ? "accepted" : q.response === "declined" ? "declined" : d.status !== "quote_sent" ? "closed" : expired ? "expired" : "open";

  return (
    <V5Frame>
      <div className="wrap prep-wrap">
        <div className="prep-intro">
          <div className="eyebrow">Custom wig · {String(d.reference ?? "")}</div>
          <h1>{state === "accepted" ? `Thank you, ${first}.` : state === "declined" ? "Thanks for letting us know." : `Your quote, ${first}.`}</h1>
          <p>
            {state === "accepted"
              ? "You've accepted this quote. We'll send your secure invoice shortly — your piece goes into production once it's paid."
              : state === "declined"
                ? "This quote is closed. Whenever you'd like to try another design or talk it through, we're here."
                : "Here's your personal quote for the piece you designed. Nothing is charged until you accept and pay the secure invoice."}
          </p>
        </div>

        <div className="prep-card qt-card">
          <div className="qt-price">
            <span>Your price</span>
            <b>{money(q.price)}</b>
            <small>{state === "open" ? `Valid until ${longDate(q.validUntil)}` : state === "expired" ? `Expired ${longDate(q.validUntil)}` : `Quoted ${longDate(q.sentAt)}`}</small>
          </div>

          <dl className="trk-kv qt-kv">
            <div><dt>Your design</dt><dd>{String(d.summary ?? "Custom wig")}</dd></div>
            {wig ? <div><dt>Wig name</dt><dd>{wig}</dd></div> : null}
            {q.leadTime ? <div><dt>Ready in</dt><dd>{q.leadTime}</dd></div> : null}
          </dl>

          {q.includes ? (
            <div className="qt-block"><h2>What&apos;s included</h2><p>{q.includes}</p></div>
          ) : null}
          {q.note ? (
            <div className="qt-block"><h2>A note from Bimz</h2><p>{q.note}</p></div>
          ) : null}

          {design.length ? (
            <details className="qt-design">
              <summary>Your full design ({design.length} choices)</summary>
              <dl className="trk-kv">
                {design.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
              </dl>
            </details>
          ) : null}

          <QuoteRespond code={code} state={state} />
          <p className="prep-note">Questions? Reply to your quote email or call +1 (832) 359-9658.</p>
        </div>
      </div>
    </V5Frame>
  );
}
