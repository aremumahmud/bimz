import "server-only";
import type { NextResponse } from "next/server";
import type { StaffUser } from "@/lib/authz";
import { createAdminClient } from "@/lib/supabase/admin";
import { runReadTool, buildProposal, resolveProduct } from "@/lib/ai/assistant";
import { runJourneyAction } from "@/lib/admin/journeyActions";
import { runBuildAction } from "@/lib/admin/buildActions";
import { movePipelineCard } from "@/lib/pipelineMove";
import { getPipelineCards } from "@/lib/admin/pipelineData";
import { clientForms } from "@/lib/admin/consultationData";
import { TRACKS, type TrackKey } from "@/lib/pipeline";
import { stageInfo } from "@/lib/buildRequestStatus";
import { questionsOf, money, isExpired, type HistoryItem, type Quote, type Invoice } from "@/lib/buildQuote";
import { stripTags } from "@/lib/text";
import { siteUrl } from "@/lib/journey/notify";
import { trackingUrl } from "@/lib/shipmentTracking";
import { adjustVariantInventory, resolveVariantInventory } from "@/lib/shopify/inventory";
import { updateProduct, getProductDetail, listProducts } from "@/lib/shopify/adminProducts";
import { createPercentageDiscount } from "@/lib/shopify/discounts";
import { revalidateStorefront } from "@/lib/revalidateStorefront";
import { subscriberStats, sendCampaign, importSubscribers } from "@/lib/newsletter";
import { sendEmail } from "@/lib/email/resend";
import { buildNewsletterHtml } from "@/lib/email/template";
import { revokeAll } from "@/lib/mcp/auth";
import { getStudios, primaryOf } from "@/lib/studios";
import type { Studio } from "@/lib/studioTypes";
import { getAvailableDays } from "@/lib/availability";

/* Bimz admin tools for MCP clients (Claude, ChatGPT…). Every action reuses the
   same server functions as the admin pages, so rules and client emails match.
   Anything that emails a client, takes or marks money, publishes a discount or
   sends a newsletter needs `confirm: true` — the first call returns a preview. */

export type Ctx = { staff: StaffUser; db: ReturnType<typeof createAdminClient> };
export type ToolResult = { text: string; data?: unknown; isError?: boolean };
type Schema = Record<string, unknown>;
export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Schema;
  annotations: { readOnlyHint?: boolean; destructiveHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  run: (ctx: Ctx, a: Record<string, unknown>) => Promise<ToolResult>;
};

/* ---------------- helpers ---------------- */

const base = () => siteUrl();
const link = (path: string) => `${base()}${path}`;
const ok = (text: string, data?: unknown): ToolResult => ({ text, data });
const err = (text: string, data?: unknown): ToolResult => ({ text, data, isError: true });
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** Safe text for PostgREST ilike filters inside .or(): no filter syntax, wildcards escaped. */
const searchTerm = (v: unknown) => str(v).replace(/[,()"*:]/g, " ").replace(/[\\%_]/g, (c) => `\\${c}`).slice(0, 80);
const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN);
const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " CT" : null;
const obj = (properties: Schema, required: string[] = []): Schema => ({ type: "object", properties, required, additionalProperties: false });
const CONFIRM = { type: "boolean", description: "Set true to actually do it. Without it you get a preview of exactly what will happen (and who gets emailed)." };
const NOTIFY = { type: "boolean", description: "Email the client about this change (default true where the step sends an email)." };

async function unwrap(res: NextResponse): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, data };
}
const fromRes = async (res: NextResponse, success: (d: Record<string, unknown>) => string) => {
  const r = await unwrap(res);
  return r.ok ? ok(success(r.data), r.data) : err(String(r.data.error || `Failed (${r.status}).`), r.data);
};
/* ---------- studio helpers ---------- */
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const STUDIO_ARG = { type: "string", description: "Studio id or name (e.g. frisco, oakville). Leave out for the main studio." };
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const toMin = (t: string): number | null => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t).trim());
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return Number(m[2]) < 60 && v >= 0 && v <= 1440 ? v : null;
};
/** Resolve a studio (by id or name) and which tables hold its calendar. */
type StudioCal = { error: string } | { studio: Studio; primary: boolean; migrated: boolean; t: { windows: string; blackouts: string } };
async function studioCal(arg: unknown): Promise<StudioCal> {
  const { studios, migrated } = await getStudios();
  const q = typeof arg === "string" ? arg.trim().toLowerCase() : "";
  const studio = q ? studios.find((x) => x.id === q || x.name.toLowerCase() === q || x.name.toLowerCase().startsWith(q) || x.place.toLowerCase().startsWith(q)) : primaryOf(studios);
  if (!studio) return { error: `I couldn't find a studio called "${arg}". The studios are: ${studios.map((x) => x.name).join(", ")}.` };
  const primary = studio.isPrimary || !migrated;
  const t = primary ? { windows: "availability_windows", blackouts: "availability_blackouts" } : { windows: "studio_windows", blackouts: "studio_blackouts" };
  return { studio, primary, migrated, t };
}

const preview = (what: string, details: Record<string, unknown> = {}) =>
  ok(`PREVIEW: nothing has been done yet.\n${what}\nExplain this to the user gently in plain words and ask if they would like you to go ahead. Only if they say yes, call this tool again with the same arguments plus "confirm": true and the confirm_token below.`, { preview: true, ...details });

async function bookingContact(db: Ctx["db"], id: string) {
  const { data } = await db.from("bookings").select("id, details, slot_start, appointment_when, appointment_type, status, is_medical, user_id").eq("id", id).maybeSingle();
  return data;
}

/* ---------------- tools ---------------- */

export const TOOLS: Tool[] = [
  /* ---------- overview ---------- */
  {
    name: "get_overview",
    title: "Today at Bimz",
    description: "Start here. Today's consultations and aftercare visits, custom builds needing attention (client questions waiting, accepted but not invoiced), what's in production and shipping, open tasks and failed emails. Times are US Central.",
    inputSchema: obj({}),
    annotations: { readOnlyHint: true },
    run: async ({ db }) => {
      const [today, builds, questions, pipeline, tasks, emails] = await Promise.all([
        runReadTool("getConsultations", { when: "today", kind: "all" }),
        runReadTool("getCustomBuilds", { stage: "open" }),
        runReadTool("getCustomBuilds", { stage: "questions" }),
        runReadTool("getPipelineSummary", {}),
        db.from("tasks").select("id", { count: "exact", head: true }).in("status", ["open", "in_progress", "waiting"]),
        runReadTool("getEmailProblems", { days: 2 }),
      ]);
      const t = today as { count: number; items: { title: string; sub: string; status: string; href: string }[] };
      const b = builds as { byStage: Record<string, number> };
      const q = questions as { count: number; items: { title: string; href: string }[] };
      const e = emails as { count: number; reasons: Record<string, number> };
      const lines = [
        `Today: ${t.count} appointment${t.count === 1 ? "" : "s"}${t.items.length ? "\n" + t.items.map((i) => `- ${i.sub} — ${i.title} (${i.status}) ${link(i.href)}`).join("\n") : ""}`,
        `Custom builds by stage: ${Object.entries(b.byStage).map(([k, v]) => `${k} ${v}`).join(", ") || "none open"}`,
        q.count ? `Client questions waiting: ${q.count}\n${q.items.map((i) => `- ${i.title} ${link(i.href)}`).join("\n")}` : "No client questions waiting.",
        `Open tasks: ${tasks.count ?? 0}`,
        e.count ? `Failed emails (48h): ${e.count} — ${Object.entries(e.reasons).map(([k, v]) => `${k} ×${v}`).join("; ")}` : "No failed emails in the last 48 hours.",
      ];
      return ok(lines.join("\n\n"), { today, builds, questions, pipeline, openTasks: tasks.count ?? 0, emails });
    },
  },
  {
    name: "get_revenue",
    title: "Revenue",
    description: "Net sales and order count from real Shopify orders for a period, optionally medical or fashion only. Never estimate — report exactly what this returns.",
    inputSchema: obj({ range: { type: "string", enum: ["week", "month", "quarter", "6months", "year"] }, segment: { type: "string", enum: ["all", "medical", "fashion"] } }, ["range"]),
    annotations: { readOnlyHint: true, openWorldHint: true },
    run: async (_c, a) => {
      const r = (await runReadTool("getRevenue", { range: str(a.range) || "month", segment: str(a.segment) || "all" })) as Record<string, unknown>;
      return ok(`Revenue (${a.range}, ${r.segment}): ${r.currency ?? ""} ${Math.round(Number(r.netSales) || 0).toLocaleString()} net from ${r.orders ?? 0} orders. ${r.note ?? `Source: ${r.dataSource}`}`, r);
    },
  },
  {
    name: "get_pipeline",
    title: "Pipeline boards",
    description: "Every card on the consultation, aftercare, custom-build (including consultation orders in production) and shipping boards, with ids and current column. Use the ids with move_pipeline_card.",
    inputSchema: obj({ track: { type: "string", enum: ["consultation", "aftercare", "build", "shipping", "all"] } }),
    annotations: { readOnlyHint: true },
    run: async (_c, a) => {
      const want = str(a.track) || "all";
      const cards = (await getPipelineCards()).filter((c) => want === "all" || c.track === want);
      const by: Record<string, string[]> = {};
      for (const c of cards) {
        const col = TRACKS[c.track].columns.find((x) => x.key === c.status)?.label ?? c.status;
        const k = `${TRACKS[c.track].label} → ${col}`;
        (by[k] ??= []).push(`${c.name} — ${c.title} [id ${c.id}]`);
      }
      const text = Object.entries(by).map(([k, v]) => `${k} (${v.length})\n${v.map((x) => `- ${x}`).join("\n")}`).join("\n\n") || "The boards are empty.";
      return ok(text, { cards: cards.map((c) => ({ id: c.id, track: c.track, status: c.status, name: c.name, title: c.title, sub: c.sub, url: link(c.href) })) });
    },
  },
  {
    name: "list_tasks",
    title: "Tasks",
    description: "Follow-up tasks (open, overdue or all) with ids.",
    inputSchema: obj({ filter: { type: "string", enum: ["open", "overdue", "all"] } }),
    annotations: { readOnlyHint: true },
    run: async (_c, a) => {
      const r = (await runReadTool("getTasks", { filter: str(a.filter) || "open" })) as { tasks: { id: string; title: string; status: string; priority: string; due_at: string | null }[] };
      return ok(r.tasks.length ? r.tasks.map((t) => `- ${t.title} (${t.status}, ${t.priority})${t.due_at ? ` due ${when(t.due_at)}` : ""} [id ${t.id}]`).join("\n") : "No tasks.", r);
    },
  },
  {
    name: "update_task",
    title: "Update a task",
    description: "Set a task's status (open, in_progress, waiting, done).",
    inputSchema: obj({ id: { type: "string" }, status: { type: "string", enum: ["open", "in_progress", "waiting", "done"] } }, ["id", "status"]),
    annotations: { idempotentHint: true },
    run: async ({ db }, a) => {
      const { data, error } = await db.from("tasks").update({ status: str(a.status) }).eq("id", str(a.id)).select("title");
      if (error || !data?.length) return err("Task not found.");
      return ok(`Task "${data[0].title}" is now ${a.status}.`);
    },
  },
  {
    name: "get_email_problems",
    title: "Failed emails",
    description: "Emails to clients or staff that failed to send recently, with the reason.",
    inputSchema: obj({ days: { type: "number", minimum: 1, maximum: 30 } }),
    annotations: { readOnlyHint: true },
    run: async (_c, a) => {
      const r = (await runReadTool("getEmailProblems", { days: num(a.days) || 7 })) as { count: number; reasons: Record<string, number>; items: { title: string; sub: string; status: string }[] };
      return ok(r.count ? `${r.count} failed: ${Object.entries(r.reasons).map(([k, v]) => `${k} ×${v}`).join("; ")}\n${r.items.map((i) => `- ${i.title} → ${i.sub}`).join("\n")}` : "No failed emails.", r);
    },
  },

  /* ---------- consultations & aftercare ---------- */
  {
    name: "list_consultations",
    title: "Consultations & aftercare visits",
    description: "Consultation and aftercare bookings with filters. Returns ids for get_consultation and actions.",
    inputSchema: obj({
      kind: { type: "string", enum: ["consultation", "aftercare", "all"] },
      status: { type: "array", items: { type: "string", enum: ["requested", "confirmed", "completed", "no_show", "cancelled"] }, description: "Default: requested + confirmed" },
      from: { type: "string", description: "ISO date (inclusive), by appointment time" },
      to: { type: "string", description: "ISO date (inclusive)" },
      medical: { type: "boolean" },
      query: { type: "string", description: "Client name or email" },
      limit: { type: "number", maximum: 100 },
    }),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      const statuses = Array.isArray(a.status) && a.status.length ? (a.status as string[]) : ["requested", "confirmed"];
      let q = db.from("bookings").select("id, status, slot_start, appointment_when, appointment_type, is_medical, details, created_at").in("status", statuses).order("slot_start", { ascending: true, nullsFirst: false }).limit(Math.min(100, num(a.limit) || 40));
      if (str(a.from)) q = q.gte("slot_start", new Date(str(a.from)).toISOString());
      if (str(a.to)) q = q.lte("slot_start", new Date(new Date(str(a.to)).getTime() + 864e5 - 1).toISOString());
      if (typeof a.medical === "boolean") q = q.eq("is_medical", a.medical);
      const s = searchTerm(a.query);
      if (s) q = q.or(`details->>fullName.ilike.*${s}*,details->>email.ilike.*${s}*`);
      const { data } = await q;
      const kind = str(a.kind) || "all";
      const rows = (data ?? []).filter((b) => kind === "all" || ((b.details as { purpose?: string })?.purpose === "aftercare") === (kind === "aftercare"));
      const items = rows.map((b) => {
        const d = (b.details ?? {}) as { fullName?: string; email?: string; purpose?: string };
        return { id: b.id, name: stripTags(d.fullName) || "Client", email: d.email ?? null, when: when(b.slot_start) ?? b.appointment_when, type: b.appointment_type, kind: d.purpose === "aftercare" ? "aftercare" : "consultation", medical: b.is_medical, status: b.status, url: link(`/admin/consultations/${b.id}`) };
      });
      return ok(items.length ? items.map((i) => `- ${i.when ?? "Time TBC"} · ${i.name} · ${i.kind}${i.medical ? " (medical)" : ""} · ${i.status} [id ${i.id}]`).join("\n") : "No bookings match.", { count: items.length, items });
    },
  },
  {
    name: "get_consultation",
    title: "Consultation details",
    description: "Everything about one booking: client, time, notes, aftercare needs, intake answers, prep form, signed forms and what's missing, brief, specification and the order it started.",
    inputSchema: obj({ id: { type: "string" } }, ["id"]),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      const { data: bk } = await db.from("bookings").select("*").eq("id", str(a.id)).maybeSingle();
      if (!bk) return err("Booking not found.");
      const d = (bk.details ?? {}) as Record<string, unknown> & { fullName?: string; email?: string; mobile?: string; note?: string; purpose?: string; aftercare?: unknown };
      const [forms, { data: prep }, { data: spec }, { data: journey }] = await Promise.all([
        clientForms({ bookingId: bk.id, userId: bk.user_id, email: d.email ?? null }),
        db.from("consultation_prep").select("status, responses, submitted_at").eq("booking_id", bk.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        bk.specification_id ? db.from("specifications").select("*").eq("id", bk.specification_id).maybeSingle() : Promise.resolve({ data: null }),
        bk.specification_id ? db.from("order_journeys").select("id, fulfilment_status, final_price").eq("specification_id", bk.specification_id).limit(1).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      const signed = [...new Set(forms.consents.map((c) => c.type))];
      const required = ["intake", "consult_fitting", ...(bk.is_medical ? ["cranial_prosthesis"] : [])];
      const missing = required.filter((r) => (r === "intake" ? !forms.intake : !signed.includes(r)));
      const answers = (forms.intake?.data.answers ?? {}) as Record<string, unknown>;
      const out = {
        id: bk.id,
        url: link(`/admin/consultations/${bk.id}`),
        client: { name: stripTags(d.fullName), email: d.email ?? null, mobile: d.mobile ?? null, account: Boolean(bk.user_id) },
        when: when(bk.slot_start) ?? bk.appointment_when,
        type: bk.appointment_type,
        kind: d.purpose === "aftercare" ? "aftercare" : "consultation",
        medical: bk.is_medical,
        status: bk.status,
        note: d.note ?? null,
        aftercare: d.aftercare ?? null,
        forms: { intakeReceived: Boolean(forms.intake), signed, missingRequired: missing },
        intakeAnswers: answers,
        prep: prep ? { status: prep.status, responses: prep.responses, submittedAt: prep.submitted_at } : null,
        brief: bk.brief ?? null,
        specification: spec ?? null,
        order: journey ? { id: journey.id, status: journey.fulfilment_status, price: journey.final_price, url: link(`/admin/orders/${journey.id}`) } : null,
      };
      const text = [
        `${out.client.name || "Client"} — ${out.kind}${out.medical ? " (medical)" : " (fashion)"}, ${out.status}, ${out.when ?? "time TBC"} (${out.type ?? "—"})`,
        `Email ${out.client.email ?? "—"} · Mobile ${out.client.mobile ?? "—"} · ${out.client.account ? "signed-in client" : "guest"}`,
        out.note ? `Note: ${out.note}` : "",
        `Forms: intake ${out.forms.intakeReceived ? "received" : "missing"}; signed ${signed.join(", ") || "none"}; ${missing.length ? `MISSING required: ${missing.join(", ")}` : "everything required is in place"}`,
        out.prep ? `Prep form: ${out.prep.status}` : "Prep form: not sent",
        out.specification ? `Specification: ${(spec as { status: string }).status}` : "No specification yet",
        out.order ? `Order: ${out.order.status} ${out.order.url}` : "",
        out.url,
      ].filter(Boolean).join("\n");
      return ok(text, out);
    },
  },
  {
    name: "set_consultation_kind",
    title: "Mark a consultation medical or fashion",
    description: "Medical adds the cranial prosthesis consent to the required forms.",
    inputSchema: obj({ booking_id: { type: "string" }, medical: { type: "boolean" }, confirm: CONFIRM }, ["booking_id", "medical"]),
    annotations: { idempotentHint: true },
    run: async ({ staff, db }, a) => {
      const bk = await bookingContact(db, str(a.booking_id));
      if (!bk) return err("Booking not found.");
      if (a.confirm !== true) return preview(`Mark ${stripTags((bk.details as { fullName?: string })?.fullName)}'s consultation as ${a.medical ? "MEDICAL (adds the cranial prosthesis consent to the required forms)" : "FASHION (cranial consent no longer required)"}.`);
      return fromRes(await runJourneyAction(staff, { action: "set_booking_kind", bookingId: bk.id, medical: a.medical === true }, base()), () => `Marked as ${a.medical ? "medical" : "fashion"}.`);
    },
  },
  {
    name: "send_prep_form",
    title: "Email the prep form",
    description: "Email the client a private link to share photos and details before their consultation (re-sends the same link if one is open).",
    inputSchema: obj({ booking_id: { type: "string" }, confirm: CONFIRM }, ["booking_id"]),
    annotations: {},
    run: async ({ staff, db }, a) => {
      const bk = await bookingContact(db, str(a.booking_id));
      if (!bk) return err("Booking not found.");
      const d = (bk.details ?? {}) as { fullName?: string; email?: string };
      if (a.confirm !== true) return preview(`Email the prep form to ${stripTags(d.fullName)} <${d.email ?? "no email on file"}>.`);
      return fromRes(await runJourneyAction(staff, { action: "send_prep", bookingId: bk.id }, base()), (r) => (r.emailed ? "Prep form emailed." : `No email sent — share this link: ${r.link}`));
    },
  },
  {
    name: "save_consultation_brief",
    title: "Save the consultation brief",
    description: "Write the consultant's brief for a consultation (you prepare it from get_consultation: intake, prep and design). Shown on the consultation's Brief & specification tab. Never include health details beyond what the consultant needs.",
    inputSchema: obj({
      booking_id: { type: "string" },
      summary: { type: "string" },
      requested: { type: "array", items: { type: "string" }, description: "What the client asked for, short phrases" },
      missing_info: { type: "array", items: { type: "string" } },
      questions_to_confirm: { type: "array", items: { type: "string" } },
    }, ["booking_id", "summary"]),
    annotations: { idempotentHint: true },
    run: async ({ db, staff }, a) => {
      const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").map((x) => (x as string).slice(0, 200)).slice(0, 20) : []);
      const brief = { summary: str(a.summary).slice(0, 3000), requested: list(a.requested), missingInfo: list(a.missing_info), questionsToConfirm: list(a.questions_to_confirm), by: staff.email, at: new Date().toISOString() };
      const { data, error } = await db.from("bookings").update({ brief }).eq("id", str(a.booking_id)).select("id");
      return error || !data?.length ? err("Booking not found.") : ok("Brief saved to the consultation.", { url: link(`/admin/consultations/${a.booking_id}`) });
    },
  },
  {
    name: "save_specification",
    title: "Save the draft specification",
    description: "Create or update the consultation's draft wig specification (one draft per consultation). Confirm it later with confirm_specification.",
    inputSchema: obj({
      booking_id: { type: "string" },
      size: { type: "string" }, cap: { type: "string" }, texture: { type: "string" }, colour: { type: "string" },
      length: { type: "string" }, density: { type: "string" }, construction: { type: "string" }, special: { type: "string" },
    }, ["booking_id"]),
    annotations: { idempotentHint: true },
    run: async ({ staff, db }, a) => {
      const bk = await bookingContact(db, str(a.booking_id));
      if (!bk) return err("Booking not found.");
      const fields = Object.fromEntries(["size", "cap", "texture", "colour", "length", "density", "construction", "special"].map((k) => [k, str(a[k])]));
      return fromRes(await runJourneyAction(staff, { action: "create_spec", consultationId: bk.id, userId: bk.user_id, ...fields }, base()), (r) => `Draft specification ${r.updated ? "updated" : "saved"} [spec id ${r.specificationId}].`);
    },
  },
  {
    name: "confirm_specification",
    title: "Confirm the specification and start the order",
    description: "Locks the consultation's specification at the agreed price and creates the order. It does not charge or email the client — create the invoice next with create_order_invoice.",
    inputSchema: obj({ booking_id: { type: "string" }, price: { type: "number", exclusiveMinimum: 0 }, confirm: CONFIRM }, ["booking_id", "price"]),
    annotations: {},
    run: async ({ staff, db }, a) => {
      const { data: bk } = await db.from("bookings").select("specification_id, details").eq("id", str(a.booking_id)).maybeSingle();
      if (!bk?.specification_id) return err("Save a draft specification first (save_specification).");
      const price = num(a.price);
      if (!(price > 0)) return err("Give the agreed price.");
      if (a.confirm !== true) return preview(`Confirm the specification for ${stripTags((bk.details as { fullName?: string })?.fullName)} at ${money(price)} and start the order. It can't be edited afterwards.`);
      return fromRes(await runJourneyAction(staff, { action: "confirm_spec", specId: bk.specification_id, finalPrice: price, priceSource: "consultant_adjusted" }, base()), (r) => `Confirmed — order started ${link(`/admin/orders/${r.journeyId}`)}. Next: create_order_invoice.`);
    },
  },

  /* ---------- custom builds ---------- */
  {
    name: "list_custom_builds",
    title: "Custom-build requests",
    description: "Builder requests by stage: 'open' (default), 'questions' (client question waiting), or a specific stage.",
    inputSchema: obj({ stage: { type: "string", enum: ["open", "questions", "new", "reviewing", "quote_sent", "accepted", "invoiced", "paid", "in_production", "produced", "declined", "all"] } }),
    annotations: { readOnlyHint: true },
    run: async (_c, a) => {
      const r = (await runReadTool("getCustomBuilds", { stage: str(a.stage) || "open" })) as { count: number; items: { title: string; sub: string; status: string; href: string }[] };
      return ok(r.items.length ? r.items.map((i) => `- ${i.title} · ${i.sub} · ${i.status} [id ${i.href.split("/").pop()}]`).join("\n") : "No requests match.", r);
    },
  },
  {
    name: "get_custom_build",
    title: "Custom-build details",
    description: "One builder request: design, contact, stage, quote (price, valid until, opened/answered), client questions, invoice, production dates and the activity log.",
    inputSchema: obj({ id: { type: "string" } }, ["id"]),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      const { data: row } = await db.from("form_submissions").select("id, created_at, client_name, client_user_id, data").eq("id", str(a.id)).eq("type", "builder_request").maybeSingle();
      if (!row) return err("Build request not found.");
      const d = (row.data ?? {}) as Record<string, unknown>;
      const q = (d.quote as Quote | undefined) ?? null;
      const inv = (d.invoice as Invoice | undefined) ?? null;
      const contact = (d.contact ?? {}) as { name?: string; email?: string; phone?: string; contactPref?: string };
      const qs = questionsOf(d.history as HistoryItem[]);
      const out = {
        id: row.id,
        url: link(`/admin/builds/${row.id}`),
        reference: d.reference,
        stage: stageInfo(String(d.status || "new")).label,
        status: d.status || "new",
        category: d.category,
        summary: d.summary,
        client: { name: stripTags(contact.name || row.client_name), email: contact.email ?? null, phone: contact.phone ?? null, prefers: contact.contactPref ?? "Email", account: Boolean(row.client_user_id) },
        design: d.design,
        proposedName: d.proposedName ?? null,
        nameDecision: d.proposedNameStatus ?? null,
        quote: q ? { version: q.version, price: q.price, leadTime: q.leadTime, includes: q.includes, note: q.note, validUntil: q.validUntil, expired: isExpired(q), viewedAt: q.viewedAt ?? null, response: q.response ?? null, responseMessage: q.responseMessage ?? null } : null,
        questions: qs,
        invoice: inv ? { name: inv.name, price: inv.price, url: inv.invoiceUrl, orderId: inv.journeyId } : null,
        clientNote: d.clientNote ?? null,
        history: ((d.history as HistoryItem[]) ?? []).slice(-15),
      };
      const text = [
        `${out.client.name} — ${out.summary} (${out.reference}) · ${out.category} · stage: ${out.stage}`,
        `Contact: ${out.client.email ?? "—"}${out.client.phone ? `, ${out.client.phone}` : ""} (prefers ${out.client.prefers})`,
        out.quote ? `Quote v${out.quote.version}: ${money(out.quote.price)}${out.quote.leadTime ? `, ready in ${out.quote.leadTime}` : ""}, ${out.quote.response ? `client ${out.quote.response}` : out.quote.expired ? "expired" : out.quote.viewedAt ? "opened, not answered" : "not opened yet"}` : "No quote yet.",
        qs.filter((x) => !x.answered).length ? `Questions waiting:\n${qs.filter((x) => !x.answered).map((x) => `- "${x.text}"`).join("\n")}` : "",
        out.invoice ? `Invoice ${out.invoice.name} for ${money(out.invoice.price)}` : "",
        out.url,
      ].filter(Boolean).join("\n");
      return ok(text, out);
    },
  },
  {
    name: "send_build_quote",
    title: "Send a quote (or revised quote)",
    description: "Email the client their quote with a private link to accept, decline or ask a question. Sending again creates a revised version and retires the old link. Also records the wig-name decision.",
    inputSchema: obj({
      id: { type: "string" },
      price: { type: "number", exclusiveMinimum: 0 },
      lead_time: { type: "string", description: "e.g. '3–4 weeks after payment'" },
      includes: { type: "string", description: "What's included, one item per line" },
      note: { type: "string", description: "Personal note to the client" },
      valid_days: { type: "number", enum: [7, 14, 30] },
      name_decision: { type: "string", enum: ["approved", "changed", "pending_approval"], description: "Only if the client proposed a wig name" },
      suggested_name: { type: "string", description: "When name_decision is 'changed'" },
      confirm: CONFIRM,
    }, ["id", "price"]),
    annotations: {},
    run: async ({ staff, db }, a) => {
      const { data: row } = await db.from("form_submissions").select("client_name, data").eq("id", str(a.id)).maybeSingle();
      if (!row) return err("Build request not found.");
      const d = (row.data ?? {}) as { contact?: { name?: string; email?: string }; summary?: string; quote?: Quote };
      if (a.confirm !== true) return preview(`Email ${d.quote ? "a REVISED quote" : "a quote"} of ${money(num(a.price))} for "${d.summary}" to ${stripTags(d.contact?.name || row.client_name)} <${d.contact?.email ?? "no email"}>${a.lead_time ? `, ready in ${a.lead_time}` : ""}, valid ${num(a.valid_days) || 14} days.`);
      return fromRes(
        await runBuildAction(staff, { id: str(a.id), action: "send_quote", price: num(a.price), leadTime: str(a.lead_time), includes: str(a.includes), note: str(a.note), validDays: num(a.valid_days) || 14, nameStatus: str(a.name_decision) || undefined, approvedName: str(a.suggested_name) }),
        (r) => (r.emailed ? "Quote emailed. You'll be notified when the client answers." : `Quote saved but the email failed — send this link: ${r.link}`),
      );
    },
  },
  {
    name: "reply_to_build_question",
    title: "Reply to a client's question",
    description: "Email the client your answer to their latest question about the quote (includes their quote link while it's open).",
    inputSchema: obj({ id: { type: "string" }, message: { type: "string" }, confirm: CONFIRM }, ["id", "message"]),
    annotations: {},
    run: async ({ staff, db }, a) => {
      const { data: row } = await db.from("form_submissions").select("client_name, data").eq("id", str(a.id)).maybeSingle();
      if (!row) return err("Build request not found.");
      const d = (row.data ?? {}) as { contact?: { name?: string; email?: string }; history?: HistoryItem[] };
      const open = questionsOf(d.history).filter((x) => !x.answered);
      if (a.confirm !== true) return preview(`Email ${stripTags(d.contact?.name || row.client_name)} <${d.contact?.email ?? "no email"}>:\n"${str(a.message)}"${open.length ? `\n(in reply to: "${open[open.length - 1].text}")` : ""}`);
      return fromRes(await runBuildAction(staff, { id: str(a.id), action: "reply", message: str(a.message) }), () => "Reply emailed and logged.");
    },
  },
  {
    name: "build_step",
    title: "Move a custom build forward",
    description:
      "Run a step on a build request: start_review, mark_accepted (client said yes by phone/email), create_invoice (Shopify invoice + order + email), check_payment (ask Shopify), mark_paid (paid another way), start_production, mark_made (goes to the Shipping board), close (not going ahead), reopen. Steps that email or touch money need confirm.",
    inputSchema: obj({
      id: { type: "string" },
      step: { type: "string", enum: ["start_review", "mark_accepted", "create_invoice", "check_payment", "mark_paid", "start_production", "mark_made", "close", "reopen"] },
      notify: NOTIFY,
      message: { type: "string", description: "close: message to the client · mark_accepted: how they accepted (for the log)" },
      confirm: CONFIRM,
    }, ["id", "step"]),
    annotations: {},
    run: async ({ staff, db }, a) => {
      const step = str(a.step);
      const notify = a.notify !== false;
      const map: Record<string, string> = { start_review: "start_review", mark_accepted: "mark_accepted", create_invoice: "create_invoice", check_payment: "check_payment", mark_paid: "mark_paid", start_production: "start_production", mark_made: "mark_made", close: "close", reopen: "reopen" };
      if (!map[step]) return err("Unknown step.");
      const risky = step === "create_invoice" || step === "mark_paid" || (notify && ["mark_accepted", "close", "start_review", "start_production", "mark_made"].includes(step));
      if (risky && a.confirm !== true) {
        const { data: row } = await db.from("form_submissions").select("client_name, data").eq("id", str(a.id)).maybeSingle();
        const d = (row?.data ?? {}) as { contact?: { name?: string; email?: string }; quote?: Quote; summary?: string };
        const who = `${stripTags(d.contact?.name || row?.client_name)} <${d.contact?.email ?? "no email"}>`;
        const what: Record<string, string> = {
          create_invoice: `Create a Shopify invoice for ${d.quote ? money(d.quote.price) : "the quoted price"} and email the payment link to ${who}.`,
          mark_paid: `Mark "${d.summary}" as PAID (only if the money has really been received)${notify ? ` and email a receipt to ${who}` : ""}.`,
        };
        return preview(what[step] ?? `Run "${step}" on "${d.summary}"${notify ? ` and email ${who}` : ""}.`);
      }
      return fromRes(await runBuildAction(staff, { id: str(a.id), action: map[step], notify, message: str(a.message) }), (r) =>
        step === "check_payment" ? (r.paid ? `Paid${r.orderName ? ` — Shopify order ${r.orderName}` : ""}.` : "Not paid yet.") : `Done (${step})${r.emailed ? " — client emailed" : ""}.`,
      );
    },
  },
  {
    name: "build_note",
    title: "Add a note to a build request",
    description: "visible_to_client=true sets the note shown in the client's My Bimz; false adds a staff-only note to the activity log.",
    inputSchema: obj({ id: { type: "string" }, note: { type: "string" }, visible_to_client: { type: "boolean" } }, ["id", "note", "visible_to_client"]),
    annotations: {},
    run: async ({ staff }, a) =>
      fromRes(await runBuildAction(staff, { id: str(a.id), action: a.visible_to_client === true ? "client_note" : "internal_note", message: str(a.note) }), () => (a.visible_to_client ? "Note shown in My Bimz." : "Added to the activity log.")),
  },

  /* ---------- pipeline ---------- */
  {
    name: "move_pipeline_card",
    title: "Move a pipeline card",
    description:
      "Move a card to another column, with the same rules and client emails as dragging it on the board. Identify it by id (from get_pipeline) or by client name / email / reference / order number. Tracks: consultation, aftercare, build (also consultation orders: paid → in_production → produced), shipping (approved/ready_for_dispatch/dispatched/in_transit/out_for_delivery/delivered; dispatching needs carrier + tracking). Moves that email the client need confirm.",
    inputSchema: obj({
      track: { type: "string", enum: ["consultation", "aftercare", "build", "shipping"] },
      id: { type: "string" },
      client: { type: "string", description: "Instead of id: name, email, reference or order number" },
      to_status: { type: "string", description: "Column key or label" },
      notify: NOTIFY,
      carrier: { type: "string" },
      tracking: { type: "string" },
      eta: { type: "string", description: "YYYY-MM-DD" },
      confirm: CONFIRM,
    }, ["track", "to_status"]),
    annotations: {},
    run: async ({ staff }, a) => {
      const track = str(a.track) as TrackKey;
      let target: { id: string; status: string; summary: string; email: boolean } | null = null;
      const toWant = str(a.to_status);
      if (str(a.id)) {
        const col = TRACKS[track]?.columns.find((c) => c.key === toWant || c.label.toLowerCase() === toWant.toLowerCase());
        if (!col) return err(`"${toWant}" isn't a column on that board.`, { columns: TRACKS[track]?.columns.map((c) => c.key) });
        const card = (await getPipelineCards()).find((c) => c.id === str(a.id) && c.track === track);
        target = { id: str(a.id), status: col.key, summary: `Move ${card ? `${card.name} (${card.title})` : str(a.id)} → ${col.label}`, email: col.email };
      } else {
        const built = await buildProposal("proposePipelineMove", { track, client: str(a.client), toStatus: toWant, notify: a.notify, carrier: a.carrier, tracking: a.tracking, eta: a.eta });
        if (!built.proposal) return err(JSON.stringify(built.toolResult));
        const p = built.proposal.params as { id: string; status: string };
        target = { id: p.id, status: p.status, summary: built.proposal.summary, email: Boolean(TRACKS[track].columns.find((c) => c.key === p.status)?.email) };
      }
      const notify = target.email && a.notify !== false;
      if (track === "shipping" && target.status === "dispatched" && (!str(a.carrier) || !str(a.tracking))) return err("Dispatching needs the carrier and tracking number.");
      if (a.confirm !== true) {
        const paidWarn = target.status === "paid" ? " ONLY confirm if the payment has really been received." : "";
        return preview(`${target.summary.replace(/ and email the client$/, "")}${notify ? " — and email the client" : " (no email)"}.${paidWarn}`);
      }
      return fromRes(
        await movePipelineCard(staff, { track, id: target.id, status: target.status, notify, carrier: str(a.carrier) || undefined, tracking: str(a.tracking) || undefined, eta: str(a.eta) || undefined }),
        (r) => `${target!.summary.replace(/ and email the client$/, "")} — done${r.emailed ? ", client emailed" : r.emailError ? ` (email not sent: ${r.emailError})` : ""}.${r.trackUrl ? ` Tracking: ${r.trackUrl}` : ""}`,
      );
    },
  },

  /* ---------- orders ---------- */
  {
    name: "list_orders",
    title: "Orders",
    description: "Orders (consultation orders, custom builds and shop orders) with status, price and client.",
    inputSchema: obj({ status: { type: "string", enum: ["open", "unpaid", "production", "shipping", "delivered", "all"] }, limit: { type: "number", maximum: 100 } }),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      const groups: Record<string, string[]> = {
        unpaid: ["confirmed"],
        production: ["paid", "in_production", "supplier_pending", "supplier_confirmed", "received", "quality_check"],
        shipping: ["approved", "ready_for_dispatch", "dispatched", "in_transit", "out_for_delivery"],
        delivered: ["delivered"],
      };
      const want = str(a.status) || "open";
      let q = db.from("order_journeys").select("id, user_id, consultation_id, price_source, fulfilment_status, final_price, shopify_order_name, shopify_draft_order_id, created_at").order("created_at", { ascending: false }).limit(Math.min(100, num(a.limit) || 40));
      if (want === "open") q = q.neq("fulfilment_status", "delivered");
      else if (groups[want]) q = q.in("fulfilment_status", groups[want]);
      const { data } = await q;
      const users = [...new Set((data ?? []).map((j) => j.user_id).filter(Boolean))] as string[];
      const { data: profs } = users.length ? await db.from("profiles").select("id, full_name, email").in("id", users) : { data: [] };
      const pBy = new Map((profs ?? []).map((p: { id: string; full_name?: string; email?: string }) => [p.id, p]));
      const items = (data ?? []).map((j) => ({
        id: j.id,
        client: pBy.get(j.user_id as string)?.full_name || pBy.get(j.user_id as string)?.email || "Client",
        kind: j.price_source === "custom_quote" ? "custom build" : j.consultation_id ? "consultation order" : "shop order",
        status: j.fulfilment_status,
        price: j.final_price,
        order: j.shopify_order_name ?? null,
        invoiced: Boolean(j.shopify_draft_order_id),
        url: link(`/admin/orders/${j.id}`),
      }));
      return ok(items.length ? items.map((i) => `- ${i.client} · ${i.kind} · ${money(Number(i.price) || 0)} · ${i.status}${i.order ? ` · ${i.order}` : ""} [id ${i.id}]`).join("\n") : "No orders match.", { items });
    },
  },
  {
    name: "get_order",
    title: "Order details",
    description: "One order: client, kind, price, payment, specification, shipment and tracking, and its timeline.",
    inputSchema: obj({ id: { type: "string" } }, ["id"]),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      const { data: j } = await db.from("order_journeys").select("*").eq("id", str(a.id)).maybeSingle();
      if (!j) return err("Order not found.");
      const [{ data: spec }, { data: ship }, { data: events }, { data: prof }] = await Promise.all([
        j.specification_id ? db.from("specifications").select("*").eq("id", j.specification_id).maybeSingle() : Promise.resolve({ data: null }),
        db.from("shipments").select("*").eq("order_journey_id", j.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        db.from("events").select("type, created_at, payload").eq("order_journey_id", j.id).order("created_at", { ascending: true }).limit(40),
        j.user_id ? db.from("profiles").select("full_name, email").eq("id", j.user_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      const out = {
        id: j.id,
        url: link(`/admin/orders/${j.id}`),
        client: prof ? { name: prof.full_name, email: prof.email } : null,
        kind: j.price_source === "custom_quote" ? "custom build" : j.consultation_id ? "consultation order" : "shop order",
        status: j.fulfilment_status,
        price: j.final_price,
        shopifyOrder: j.shopify_order_name,
        invoiced: Boolean(j.shopify_draft_order_id),
        specification: spec,
        shipment: ship ? { carrier: ship.carrier, tracking: ship.tracking_number, shipped: ship.shipping_date, eta: ship.estimated_delivery, delivered: ship.delivered_at, clientTrackingUrl: trackingUrl(base(), ship.id) } : null,
        timeline: (events ?? []).map((e) => ({ type: e.type, at: when(e.created_at) })),
      };
      return ok(`${out.client?.name ?? "Client"} — ${out.kind}, ${money(Number(out.price) || 0)}, status ${out.status}${out.shopifyOrder ? `, ${out.shopifyOrder}` : ""}${out.shipment ? `\nShipment: ${out.shipment.carrier ?? ""} ${out.shipment.tracking ?? ""} — ${out.shipment.clientTrackingUrl}` : ""}\n${out.url}`, out);
    },
  },
  {
    name: "order_step",
    title: "Move a consultation order forward",
    description: "create_invoice (Shopify invoice, emailed to the client), check_payment (ask Shopify), start_production, mark_made (goes to the Shipping board). Custom builds use build_step instead.",
    inputSchema: obj({ id: { type: "string" }, step: { type: "string", enum: ["create_invoice", "check_payment", "start_production", "mark_made"] }, notify: NOTIFY, confirm: CONFIRM }, ["id", "step"]),
    annotations: {},
    run: async ({ staff, db }, a) => {
      const step = str(a.step);
      const notify = a.notify !== false;
      if ((step === "create_invoice" || (notify && step !== "check_payment")) && a.confirm !== true) {
        const { data: j } = await db.from("order_journeys").select("final_price, fulfilment_status").eq("id", str(a.id)).maybeSingle();
        if (!j) return err("Order not found.");
        return preview(step === "create_invoice" ? `Create the Shopify invoice for ${money(Number(j.final_price) || 0)} and email the payment link to the client.` : `${step === "start_production" ? "Start production" : "Mark as made (moves to the Shipping board)"} and email the client.`);
      }
      const action = step === "create_invoice" ? "create_draft_order" : step;
      return fromRes(await runJourneyAction(staff, { action, journeyId: str(a.id), notify }, base()), (r) =>
        step === "create_invoice" ? (r.emailed ? `Invoice emailed to ${r.emailTo}.` : `Invoice created but not emailed — link: ${r.invoiceUrl}`) : step === "check_payment" ? (r.paid ? `Paid${r.orderName ? ` (${r.orderName})` : ""}.` : "Not paid yet.") : `Done${r.emailed ? " — client emailed" : ""}.`,
      );
    },
  },

  /* ---------- shipping & clients ---------- */
  {
    name: "list_shipping",
    title: "Shipping board",
    description: "Orders being packed, dispatched, in transit or recently delivered, with carrier and tracking.",
    inputSchema: obj({ status: { type: "string", enum: ["all", "approved", "ready_for_dispatch", "dispatched", "in_transit", "out_for_delivery", "delivered"] } }),
    annotations: { readOnlyHint: true },
    run: async (_c, a) => {
      const r = (await runReadTool("getShipping", { status: str(a.status) || "all" })) as { items: { title: string; sub: string; status: string; href: string }[] };
      return ok(r.items.length ? r.items.map((i) => `- ${i.title} · ${i.status} · ${i.sub} [order id ${i.href.split("/").pop()}]`).join("\n") : "Nothing on the Shipping board.", r);
    },
  },
  {
    name: "find_client",
    title: "Find a client",
    description: "Look up a client by name or email: bookings, custom builds, intake, signed forms and which required medical forms are missing.",
    inputSchema: obj({ query: { type: "string" } }, ["query"]),
    annotations: { readOnlyHint: true },
    run: async (_c, a) => {
      const r = (await runReadTool("findClient", { query: str(a.query) })) as { heading: string; items?: { title: string; sub: string; status: string; href: string }[]; missingRequiredForms?: string[]; signedForms?: string[]; email?: string; error?: string };
      if (r.error) return err(r.error);
      return ok(`${r.heading}${r.email ? ` <${r.email}>` : ""}\n${(r.items ?? []).map((i) => `- ${i.title} · ${i.sub} · ${i.status} ${link(i.href)}`).join("\n")}${r.signedForms ? `\nSigned: ${r.signedForms.join(", ") || "none"}` : ""}${r.missingRequiredForms?.length ? `\nMissing medical forms: ${r.missingRequiredForms.join(", ")}` : ""}`, r);
    },
  },
  {
    name: "get_client_forms",
    title: "Client forms & consents",
    description: "A client's intake answers and every signed consent (with contents), by email or booking id. Health details are confidential — use only for fitting and care.",
    inputSchema: obj({ email: { type: "string" }, booking_id: { type: "string" } }),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      let email = str(a.email).toLowerCase() || null;
      let userId: string | null = null;
      if (str(a.booking_id)) {
        const bk = await bookingContact(db, str(a.booking_id));
        if (!bk) return err("Booking not found.");
        email = email ?? ((bk.details as { email?: string })?.email ?? null);
        userId = bk.user_id;
      }
      if (!email && !userId) return err("Give an email or a booking id.");
      const f = await clientForms({ bookingId: str(a.booking_id), userId, email });
      const consents = f.consents.map((c) => {
        const p = { ...(c.payload ?? {}) } as Record<string, unknown>;
        delete p.email;
        return { type: c.type, signedBy: c.signed_name, onBehalfOf: c.on_behalf, signedAt: when(c.signed_at), contents: p };
      });
      return ok(`Intake: ${f.intake ? `received ${when(f.intake.created_at)}` : "not received"}\nSigned: ${consents.map((c) => `${c.type} (${c.signedAt})`).join(", ") || "nothing yet"}`, { intake: f.intake ? { submitted: when(f.intake.created_at), answers: f.intake.data.answers, acknowledgments: f.intake.data.acknowledgments } : null, consents });
    },
  },

  /* ---------- products, stock & discounts ---------- */
  {
    name: "search_products",
    title: "Find products & stock",
    description: "Search the catalogue by name; returns products and their variants with variant ids and available stock.",
    inputSchema: obj({ query: { type: "string" } }, ["query"]),
    annotations: { readOnlyHint: true, openWorldHint: true },
    run: async (_c, a) => {
      const [variants, products] = await Promise.all([runReadTool("findVariants", { query: str(a.query) }) as Promise<{ variants: { variantId: string; product: string; variant: string; available: number }[] }>, listProducts(str(a.query))]);
      return ok(
        `${products.length} product(s):\n${products.slice(0, 15).map((p) => `- ${p.title} (${(p as { status?: string }).status ?? ""}) [product id ${p.id}]`).join("\n")}\nVariants:\n${variants.variants.map((v) => `- ${v.product}${v.variant ? ` · ${v.variant}` : ""}: ${v.available} in stock [variant id ${v.variantId}]`).join("\n") || "none"}`,
        { products: products.slice(0, 15), variants: variants.variants },
      );
    },
  },
  {
    name: "get_low_stock",
    title: "Low & out-of-stock",
    description: "Items at or below the low-stock threshold (and out of stock), from live Shopify inventory. Quote the counts exactly.",
    inputSchema: obj({}),
    annotations: { readOnlyHint: true, openWorldHint: true },
    run: async () => {
      const r = (await runReadTool("getInventory", {})) as { outCount: number; lowCount: number; threshold: number; out: { product: string; variant: string; available: number; variantId: string }[]; low: { product: string; variant: string; available: number; variantId: string }[]; note?: string };
      if (r.note) return ok(r.note, r);
      return ok(`${r.outCount} out of stock, ${r.lowCount} low (threshold ${r.threshold}).\n${[...r.out, ...r.low].map((i) => `- ${i.product}${i.variant ? ` · ${i.variant}` : ""}: ${i.available} [variant id ${i.variantId}]`).join("\n")}`, r);
    },
  },
  {
    name: "adjust_stock",
    title: "Adjust stock",
    description: "Change a variant's available stock by a delta (+ to add, − to remove). Use the variant id from search_products / get_low_stock.",
    inputSchema: obj({ variant_id: { type: "string" }, delta: { type: "integer" }, confirm: CONFIRM }, ["variant_id", "delta"]),
    annotations: { destructiveHint: true, openWorldHint: true },
    run: async ({ staff, db }, a) => {
      const delta = Math.trunc(num(a.delta));
      if (!delta) return err("Give a non-zero whole number.");
      if (Math.abs(delta) > 500) return err("That's a very large change — adjust in Shopify instead.");
      const before = await resolveVariantInventory(str(a.variant_id));
      if (!before) return err("Variant not found.");
      if (a.confirm !== true) return preview(`Change ${before.product}${before.variant ? ` (${before.variant})` : ""} stock: ${before.available} → ${before.available + delta} (${delta > 0 ? "+" : ""}${delta}).`);
      const r = await adjustVariantInventory(str(a.variant_id), delta);
      const after = await resolveVariantInventory(str(a.variant_id));
      await db.from("events").insert({ type: "inventory.adjusted", user_id: staff.id, payload: { ...r, delta, by: staff.email, via: "mcp" } });
      revalidateStorefront();
      return ok(`${r.product}${r.variant ? ` (${r.variant})` : ""}: ${r.before} → ${after?.available ?? r.after} (confirmed).`);
    },
  },
  {
    name: "update_product",
    title: "Update a product",
    description: "Rename a product, replace its description (simple HTML), or set it active/draft/archived. Identify it by name or product id.",
    inputSchema: obj({ product: { type: "string", description: "Name (or part of it) or product id" }, new_title: { type: "string" }, new_description_html: { type: "string" }, status: { type: "string", enum: ["ACTIVE", "DRAFT", "ARCHIVED"] }, confirm: CONFIRM }, ["product"]),
    annotations: { destructiveHint: true, openWorldHint: true },
    run: async ({ staff, db }, a) => {
      const q = str(a.product);
      let id = /^\d+$|^gid:\/\//.test(q) ? q : "";
      let title = q;
      if (!id) {
        const { product, choices } = await resolveProduct(q);
        if (choices) return err("Several products match — which one?", { choices });
        if (!product) return err(`No product matches "${q}".`);
        id = product.id;
        title = product.title;
      }
      if (!str(a.new_title) && !str(a.new_description_html) && !str(a.status)) return err("Nothing to change.");
      const before = await getProductDetail(id);
      if (a.confirm !== true) return preview(`Update "${before?.title ?? title}" on the live shop:${a.new_title ? `\n- rename to "${a.new_title}"` : ""}${a.status ? `\n- set status ${a.status}${a.status !== "ACTIVE" ? " (hidden from the shop)" : ""}` : ""}${a.new_description_html ? `\n- replace the description with:\n${str(a.new_description_html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600)}` : ""}`);
      await updateProduct({ id, title: str(a.new_title) || undefined, descriptionHtml: str(a.new_description_html) || undefined, status: str(a.status) || undefined });
      await db.from("events").insert({ type: "product.updated", user_id: staff.id, payload: { productId: id, title, changes: { title: a.new_title ?? null, status: a.status ?? null, description: a.new_description_html ? "replaced" : null }, by: staff.email, via: "mcp" } });
      revalidateStorefront();
      return ok(`Updated ${before?.title ?? title}${a.new_title ? ` → "${a.new_title}"` : ""}${a.status ? `, status ${a.status}` : ""}${a.new_description_html ? ", description replaced" : ""}.`);
    },
  },
  {
    name: "create_discount",
    title: "Create a discount code",
    description: "Create a Shopify percentage discount code for all products, one product, or a category (product type). Ask the scope if the user didn't say.",
    inputSchema: obj({
      percent: { type: "number", minimum: 1, maximum: 99 },
      scope: { type: "string", enum: ["all", "product", "category"] },
      product: { type: "string" },
      category: { type: "string" },
      code: { type: "string" },
      title: { type: "string" },
      starts_on: { type: "string", description: "YYYY-MM-DD" },
      ends_on: { type: "string", description: "YYYY-MM-DD" },
      confirm: CONFIRM,
    }, ["percent", "scope"]),
    annotations: { openWorldHint: true },
    run: async ({ staff, db }, a) => {
      const built = await buildProposal("proposeSale", { percentOff: num(a.percent), scope: str(a.scope), productQuery: str(a.product), category: str(a.category), code: str(a.code) || undefined, title: str(a.title) || undefined, startsOn: str(a.starts_on) || undefined, endsOn: str(a.ends_on) || undefined });
      if (!built.proposal) return err(JSON.stringify(built.toolResult));
      const p = built.proposal.params as { percent: number; code: string; productIds: string[]; startsOn: string | null; endsOn: string | null; title: string };
      if (a.confirm !== true) return preview(built.proposal.summary + ". Customers can use it as soon as it starts.");
      const r = await createPercentageDiscount({ title: p.title, code: p.code, percent: p.percent, productIds: p.productIds, startsAt: p.startsOn ? new Date(p.startsOn).toISOString() : null, endsAt: p.endsOn ? new Date(p.endsOn).toISOString() : null });
      await db.from("events").insert({ type: "discount.created", user_id: staff.id, payload: { ...r, by: staff.email, via: "mcp" } });
      return ok(`Discount ${r.code} created (${r.status}).`, r);
    },
  },

  /* ---------- reviews ---------- */
  {
    name: "list_reviews",
    title: "Reviews",
    description: "Client reviews by status: submitted (waiting for you), published, rejected, requested (asked, not written yet).",
    inputSchema: obj({ status: { type: "string", enum: ["submitted", "published", "rejected", "requested", "all"] } }),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      const st = str(a.status) || "submitted";
      let q = db.from("reviews").select("id, name, rating, body, status, submitted_at, created_at").order("created_at", { ascending: false }).limit(40);
      if (st !== "all") q = q.eq("status", st);
      const { data } = await q;
      return ok((data ?? []).length ? (data ?? []).map((r) => `- ${r.name ?? "Client"} ${r.rating ? `${r.rating}★` : ""} (${r.status}): "${(r.body ?? "").slice(0, 160)}" [id ${r.id}]`).join("\n") : "No reviews.", { items: data });
    },
  },
  {
    name: "moderate_review",
    title: "Publish or hide a review",
    description: "published = shown on the home page; rejected = hidden.",
    inputSchema: obj({ id: { type: "string" }, status: { type: "string", enum: ["published", "rejected"] }, confirm: CONFIRM }, ["id", "status"]),
    annotations: { idempotentHint: true },
    run: async ({ db }, a) => {
      if (a.confirm !== true) {
        const { data: r } = await db.from("reviews").select("name, rating, body").eq("id", str(a.id)).maybeSingle();
        if (!r) return err("Review not found.");
        return preview(`${a.status === "published" ? "Publish on the home page" : "Hide"}: ${r.name ?? "Client"} ${r.rating ?? ""}★ — "${(r.body ?? "").slice(0, 200)}"`);
      }
      const { data, error } = await db.from("reviews").update({ status: str(a.status) }).eq("id", str(a.id)).select("name");
      if (error || !data?.length) return err("Review not found.");
      revalidateStorefront();
      return ok(`Review by ${data[0].name ?? "client"} is now ${a.status}.`);
    },
  },

  /* ---------- newsletter ---------- */
  {
    name: "newsletter_overview",
    title: "Newsletter",
    description: "Subscriber counts and recent campaigns.",
    inputSchema: obj({}),
    annotations: { readOnlyHint: true },
    run: async ({ db }) => {
      const [stats, { data: camps }] = await Promise.all([subscriberStats(), db.from("newsletter_campaigns").select("subject, status, audience_count, sent_count, sent_at").order("created_at", { ascending: false }).limit(8)]);
      return ok(`${stats.subscribed} subscribed of ${stats.total} contacts.\nRecent campaigns:\n${(camps ?? []).map((c) => `- "${c.subject}" — ${c.status}, ${c.sent_count}/${c.audience_count} sent ${when(c.sent_at) ?? ""}`).join("\n") || "none"}`, { stats, campaigns: camps });
    },
  },
  {
    name: "find_subscribers",
    title: "Find subscribers",
    description: "Search newsletter contacts by email or name.",
    inputSchema: obj({ query: { type: "string" } }, ["query"]),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      const s = searchTerm(a.query);
      if (!s) return err("Give part of an email or name.");
      const { data } = await db.from("newsletter_subscribers").select("email, name, source, subscribed, created_at").or(`email.ilike.*${s}*,name.ilike.*${s}*`).limit(30);
      return ok((data ?? []).map((r) => `- ${r.email}${r.name ? ` (${r.name})` : ""} · ${r.subscribed ? "subscribed" : "unsubscribed"} · ${r.source}`).join("\n") || "No matches.", { items: data });
    },
  },
  {
    name: "add_subscribers",
    title: "Add newsletter contacts",
    description: "Add one or many contacts. Only people who agreed to hear from Bimz; anyone who unsubscribed before is never re-added.",
    inputSchema: obj({ contacts: { type: "array", items: obj({ email: { type: "string" }, name: { type: "string" } }, ["email"]), maxItems: 1000 }, consent: { type: "boolean", description: "Must be true: the USER confirmed these people agreed to receive emails from Bimz" }, confirm: CONFIRM }, ["contacts", "consent"]),
    annotations: {},
    run: async (_c, a) => {
      if (a.consent !== true) return err("Only add people who agreed to receive emails from Bimz (set consent: true once the user confirms).");
      const rows = (Array.isArray(a.contacts) ? a.contacts : []).slice(0, 1000) as { email: string; name?: string }[];
      if (a.confirm !== true) return preview(`Add ${rows.length} contact(s) to the newsletter list, e.g. ${rows.slice(0, 3).map((r) => r.email).join(", ")}. The user confirms they agreed to receive emails.`);
      const r = await importSubscribers(rows.map((x) => ({ email: x.email, name: x.name ?? null })), "mcp");
      return ok(`Added ${r.added}. Already subscribed ${r.alreadySubscribed}. Skipped ${r.skippedUnsubscribed} who unsubscribed before. Invalid ${r.invalid}.`, r);
    },
  },
  {
    name: "send_newsletter",
    title: "Send a newsletter",
    description: "Send a Bimz Insider newsletter (subject + body HTML using <p>, <h2>, <ul>, <a>). Use test_email first to send one copy to yourself. Sending to everyone needs confirm.",
    inputSchema: obj({ subject: { type: "string", maxLength: 120 }, html: { type: "string" }, test_email: { type: "string", description: "Your own email address — sends a single test copy to you instead of the list" }, confirm: CONFIRM }, ["subject", "html"]),
    annotations: { openWorldHint: true },
    run: async ({ staff }, a) => {
      const subject = str(a.subject);
      const html = str(a.html);
      if (!subject || !html) return err("Subject and body are required.");
      if (str(a.test_email)) {
        if (str(a.test_email).toLowerCase() !== (staff.email ?? "").toLowerCase()) return err(`Test copies can only go to your own address (${staff.email}).`);
        const r = await sendEmail({ to: str(a.test_email), kind: "newsletter_test", subject: `[TEST] ${subject}`, html: buildNewsletterHtml(subject, html, `${base()}/api/newsletter/unsubscribe?token=test`) });
        return r.ok ? ok(`Test sent to ${a.test_email}.`) : err(`Test failed: ${r.error}`);
      }
      const stats = await subscriberStats();
      if (a.confirm !== true) return preview(`Send "${subject}" to ${stats.subscribed} subscribers. This can't be undone.`);
      const r = await sendCampaign({ subject, html, baseUrl: base(), createdBy: staff.id });
      return r.failed && !r.sent ? err(`Nothing sent: ${r.error}`) : ok(`Sent to ${r.sent} of ${r.audience}${r.failed ? ` (${r.failed} failed: ${r.error})` : ""}.`, r);
    },
  },

  /* ---------- studios & availability ---------- */
  {
    name: "list_studios",
    title: "Studios",
    description: "The in-person studios (e.g. Frisco, Oakville): place, phone, timezone and how customers book each one (online, by phone, or hidden). The main studio also hosts video calls.",
    inputSchema: obj({}),
    annotations: { readOnlyHint: true },
    run: async () => {
      const { studios } = await getStudios();
      const how = { online: "booked online", phone: "booked by phone", hidden: "hidden from customers" } as const;
      return ok(studios.map((x) => `- ${x.name} (${x.id}): ${x.place}, ${how[x.booking]}${x.phone ? `, ${x.phone}` : ""}, ${x.timezone}${x.isPrimary ? ". Main studio, also hosts video calls" : ""}`).join("\n"), { studios });
    },
  },
  {
    name: "get_availability",
    title: "Opening hours & closed days",
    description: "One studio's weekly opening hours (in that studio's own timezone), closed days and the next open times customers can book. Leave studio out for the main studio (which also hosts video calls).",
    inputSchema: obj({ studio: STUDIO_ARG }),
    annotations: { readOnlyHint: true },
    run: async ({ db }, a) => {
      const c = await studioCal(a.studio);
      if ("error" in c) return err(c.error);
      let wq = db.from(c.t.windows).select("weekday, start_min, end_min").order("weekday").order("start_min");
      let bq = db.from(c.t.blackouts).select("day, reason").order("day");
      if (!c.primary) { wq = wq.eq("studio_id", c.studio.id); bq = bq.eq("studio_id", c.studio.id); }
      const [{ data: settings }, { data: windows }, { data: blackouts }] = await Promise.all([
        db.from("booking_settings").select("timezone, slot_minutes, lead_hours, max_advance_days").eq("id", 1).maybeSingle(),
        wq,
        bq,
      ]);
      const tz = c.primary ? settings?.timezone ?? c.studio.timezone : c.studio.timezone;
      let next: { label: string; slots: string[] }[] = [];
      try { next = (await getAvailableDays({ studioId: c.studio.id })).days.slice(0, 5).map((d) => ({ label: d.label, slots: d.slots.map((x) => x.label) })); } catch { /* best-effort */ }
      const hours = (windows ?? []).map((w) => `- ${WEEKDAYS[w.weekday]} ${hhmm(w.start_min)}–${hhmm(w.end_min)}`).join("\n") || "No hours set.";
      const booking = c.studio.booking === "online" ? "Customers book it online." : c.studio.booking === "phone" ? `Customers book it by phone (${c.studio.phone ?? "no number set"}), so these hours aren't offered online yet.` : "It's hidden from customers.";
      return ok(
        `${c.studio.name}, ${c.studio.place} (${tz}). ${booking}\nHours:\n${hours}\nClosed days: ${(blackouts ?? []).map((b) => `${b.day}${b.reason ? ` (${b.reason})` : ""}`).join(", ") || "none"}\nAppointments: ${settings?.slot_minutes ?? 60} min, at least ${settings?.lead_hours ?? 24} h notice, up to ${settings?.max_advance_days ?? 60} days ahead (shared by all studios).\nNext open: ${next.map((d) => `${d.label}: ${d.slots.slice(0, 4).join(", ")}${d.slots.length > 4 ? "…" : ""}`).join("; ") || "nothing open"}`,
        { studio: c.studio, timezone: tz, settings, windows, blackouts, next },
      );
    },
  },
  {
    name: "set_weekly_hours",
    title: "Set a studio's weekly hours",
    description: "Replace one studio's weekly opening hours. Times are in that studio's own timezone. Days not listed are closed. Existing bookings aren't changed. Leave studio out for the main studio (which also hosts video calls).",
    inputSchema: obj({
      studio: STUDIO_ARG,
      hours: { type: "array", maxItems: 28, description: "e.g. [{\"day\":\"Mon\",\"start\":\"10:00\",\"end\":\"16:00\"}]. Use two entries for split hours.", items: obj({ day: { type: "string", enum: WEEKDAYS }, start: { type: "string", description: "HH:MM, 24-hour" }, end: { type: "string", description: "HH:MM, 24-hour" } }, ["day", "start", "end"]) },
      confirm: CONFIRM,
    }, ["hours"]),
    annotations: {},
    run: async ({ db }, a) => {
      const c = await studioCal(a.studio);
      if ("error" in c) return err(c.error);
      const rows: { weekday: number; start_min: number; end_min: number }[] = [];
      for (const h of (Array.isArray(a.hours) ? a.hours : []) as { day: string; start: string; end: string }[]) {
        const weekday = WEEKDAYS.indexOf(h.day as (typeof WEEKDAYS)[number]);
        const start = toMin(h.start), end = toMin(h.end);
        if (weekday < 0 || start == null || end == null || end <= start) return err(`Check "${h.day} ${h.start}–${h.end}": use Mon–Sun and HH:MM times, ending after the start.`);
        rows.push({ weekday, start_min: start, end_min: end });
      }
      const summary = WEEKDAYS.map((d, i) => { const r = rows.filter((x) => x.weekday === i); return `${d}: ${r.length ? r.map((x) => `${hhmm(x.start_min)}–${hhmm(x.end_min)}`).join(", ") : "closed"}`; }).join("\n");
      if (a.confirm !== true) return preview(`Set ${c.studio.name}'s weekly hours (${c.studio.place} time) to:\n${summary}${c.studio.booking !== "online" ? `\nNote: ${c.studio.name} is booked ${c.studio.booking === "phone" ? "by phone" : "nowhere (hidden)"}, so customers won't see these times until it's switched to online booking.` : ""}`);
      const del = c.primary ? db.from(c.t.windows).delete().neq("id", "00000000-0000-0000-0000-000000000000") : db.from(c.t.windows).delete().eq("studio_id", c.studio.id);
      const { error: e1 } = await del;
      if (e1) return err(`Couldn't save the hours: ${e1.message}`);
      if (rows.length) {
        const { error: e2 } = await db.from(c.t.windows).insert(c.primary ? rows : rows.map((r) => ({ ...r, studio_id: c.studio.id })));
        if (e2) return err(`Couldn't save the hours: ${e2.message}`);
      }
      return ok(`Saved ${c.studio.name}'s weekly hours.\n${summary}`);
    },
  },
  {
    name: "set_closed_days",
    title: "Add or remove closed days",
    description: "Close specific dates for booking at one studio (holidays, time off) or reopen them. Existing bookings aren't changed. Leave studio out for the main studio (which also hosts video calls).",
    inputSchema: obj({ studio: STUDIO_ARG, add: { type: "array", items: obj({ day: { type: "string", description: "YYYY-MM-DD" }, reason: { type: "string" } }, ["day"]), maxItems: 60 }, remove: { type: "array", items: { type: "string" }, maxItems: 60 }, confirm: CONFIRM }),
    annotations: {},
    run: async ({ db }, a) => {
      const c = await studioCal(a.studio);
      if ("error" in c) return err(c.error);
      const add = (Array.isArray(a.add) ? a.add : []).slice(0, 60) as { day: string; reason?: string }[];
      const remove = (Array.isArray(a.remove) ? a.remove : []).filter((x): x is string => typeof x === "string").slice(0, 60);
      const okDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
      if (![...add.map((x) => x.day), ...remove].every(okDay)) return err("Use YYYY-MM-DD dates.");
      if (a.confirm !== true) return preview(`${c.studio.name}: ${add.length ? `close for bookings on ${add.map((x) => x.day).join(", ")}. ` : ""}${remove.length ? `Reopen ${remove.join(", ")}.` : ""}`);
      if (add.length) {
        const rows = add.map((x) => ({ day: x.day, reason: typeof x.reason === "string" ? stripTags(x.reason).slice(0, 200) || null : null }));
        const { error } = await db.from(c.t.blackouts).upsert(c.primary ? rows : rows.map((r) => ({ ...r, studio_id: c.studio.id })), { onConflict: c.primary ? "day" : "studio_id,day" });
        if (error) return err(`Couldn't close those days: ${error.message}`);
      }
      if (remove.length) {
        let q = db.from(c.t.blackouts).delete().in("day", remove);
        if (!c.primary) q = q.eq("studio_id", c.studio.id);
        const { error } = await q;
        if (error) return err(`Couldn't reopen those days: ${error.message}`);
      }
      return ok(`${c.studio.name}: closed ${add.length} day(s), reopened ${remove.length}.`);
    },
  },
  {
    name: "update_studio",
    title: "Change a studio's details",
    description: "Change a studio's name, place, one-line description, phone, timezone, or how customers book it: online (they pick a time; set its hours first), phone (they're shown the number) or hidden. The main studio always stays online because it hosts video calls.",
    inputSchema: obj({
      studio: { type: "string", description: "Studio id or name, e.g. oakville" },
      name: { type: "string" },
      place: { type: "string", description: "City and region, e.g. Oakville, Ontario" },
      blurb: { type: "string", description: "One line shown under the name on the booking page" },
      phone: { type: "string" },
      booking: { type: "string", enum: ["online", "phone", "hidden"] },
      timezone: { type: "string", description: "IANA timezone, e.g. America/Toronto" },
      confirm: CONFIRM,
    }, ["studio"]),
    annotations: {},
    run: async ({ db }, a) => {
      const c = await studioCal(a.studio);
      if ("error" in c) return err(c.error);
      if (!c.migrated) return err("Studios can't be edited yet (database update 0012 isn't applied).");
      const clean = (v: unknown, n: number) => (typeof v === "string" ? stripTags(v).replace(/\s+/g, " ").trim().slice(0, n) : undefined);
      const patch: Record<string, unknown> = {};
      const changes: string[] = [];
      const set = (k: string, label: string, v: unknown) => { patch[k] = v; changes.push(`${label}: ${v ?? "(none)"}`); };
      if (a.name !== undefined) { const v = clean(a.name, 80); if (!v) return err("The name can't be empty."); set("name", "Name", v); }
      if (a.place !== undefined) { const v = clean(a.place, 80); if (!v) return err("The place can't be empty."); set("place", "Place", v); }
      if (a.blurb !== undefined) set("blurb", "Line under the name", clean(a.blurb, 160) || null);
      if (a.phone !== undefined) set("phone", "Phone", clean(a.phone, 40) || null);
      if (a.timezone !== undefined) {
        const tz = String(a.timezone);
        try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); } catch { return err(`"${tz}" isn't a timezone I know. Try one like America/Toronto.`); }
        set("timezone", "Timezone", tz);
      }
      if (a.booking !== undefined) {
        const b = String(a.booking);
        if (!["online", "phone", "hidden"].includes(b)) return err("Booking must be online, phone or hidden.");
        if (c.studio.isPrimary && b !== "online") return err(`${c.studio.name} hosts video calls too, so it has to stay bookable online.`);
        if (b === "phone" && !(patch.phone ?? c.studio.phone)) return err("Add a phone number for a studio that's booked by phone.");
        set("booking", "How customers book", b === "online" ? "online (they pick a time)" : b === "phone" ? "by phone" : "hidden");
        patch.booking = b;
      }
      if (!changes.length) return err("Tell me what to change: name, place, blurb, phone, timezone or booking.");
      let note = "";
      if (patch.booking === "online" && !c.studio.isPrimary) {
        const { count } = await db.from("studio_windows").select("id", { count: "exact", head: true }).eq("studio_id", c.studio.id);
        if (!count) note = `\nNote: ${c.studio.name} has no weekly hours yet, so customers will see no times until hours are set (set_weekly_hours).`;
      }
      if (a.confirm !== true) return preview(`Update ${c.studio.name}:\n- ${changes.join("\n- ")}${note}`);
      const { error } = await db.from("studios").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", c.studio.id);
      if (error) return err(`Couldn't update ${c.studio.name}: ${error.message}`);
      return ok(`Updated ${c.studio.name}.${note}`);
    },
  },

  /* ---------- account ---------- */
  {
    name: "disconnect_all_assistants",
    title: "Sign out every AI assistant",
    description: "Revoke every Claude/ChatGPT connection made with your account (including this one). Use if a device is lost or access should be reset.",
    inputSchema: obj({ confirm: CONFIRM }),
    annotations: { destructiveHint: true },
    run: async ({ staff }, a) => {
      if (a.confirm !== true) return preview("Disconnect every AI assistant using your Bimz account, including this conversation.");
      await revokeAll(staff.id);
      return ok("All assistant connections for your account are revoked. Reconnect to keep working.");
    },
  },
];

export const TOOL_BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));
