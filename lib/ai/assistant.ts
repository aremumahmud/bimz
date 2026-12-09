import "server-only";
import crypto from "crypto";
import { chat, type ChatMessage, type ToolDef } from "./textEngine";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchOrders, summariseRevenue, orderSegment, daysAgoISO } from "@/lib/shopify/analytics";
import { listInventory, summariseStock, resolveVariantInventory } from "@/lib/shopify/inventory";
import { listProducts, getProductDetail } from "@/lib/shopify/adminProducts";
import { getPipelineCards, getShippingCards } from "@/lib/admin/pipelineData";
import { TRACKS, columnOf, type TrackKey } from "@/lib/pipeline";
import { clientForms } from "@/lib/admin/consultationData";
import { stageInfo } from "@/lib/buildRequestStatus";
import { questionsOf, type HistoryItem } from "@/lib/buildQuote";
import { stripTags } from "@/lib/text";
import { STAFF_GUIDE } from "./bimzKnowledge";

// BIMZ AI admin assistant (spec §14–16) — extended.
// READ tools run immediately and their data is returned as structured `results`
// the UI renders as clickable/actionable lists. PROPOSE tools never execute —
// they produce a `proposedAction` the human confirms (Approve) in the UI, which
// then calls /api/admin/ai/execute. Async ACTION tools go to the approvals queue.

const fmtCT = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " CT";

const RANGE_DAYS: Record<string, number> = { week: 7, month: 30, quarter: 90, "6months": 180, year: 365 };

export const READ_TOOLS: ToolDef[] = [
  { type: "function", function: { name: "getRevenue", description: "Revenue for a range, optional segment. Grounded in real Shopify orders.", parameters: { type: "object", properties: { range: { type: "string", enum: ["week", "month", "quarter", "6months", "year"] }, segment: { type: "string", enum: ["all", "medical", "fashion"] } }, required: ["range"] } } },
  { type: "function", function: { name: "getOrdersInProgress", description: "Active order journeys grouped by fulfilment stage.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getInventory", description: "Low-stock and out-of-stock items with variant ids (live Shopify vs thresholds).", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "findVariants", description: "Search products by name and return their variants with variantId and current available stock. Use this to find the variantId before proposing an inventory change for a named product.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "getConsultations", description: "Consultations and/or aftercare visits that are requested or confirmed (today or upcoming), with time, type, medical flag and status.", parameters: { type: "object", properties: { when: { type: "string", enum: ["today", "upcoming"] }, kind: { type: "string", enum: ["consultation", "aftercare", "all"] } } } } },
  { type: "function", function: { name: "getCustomBuilds", description: "Custom wig (builder) requests with stage, quote price and whether a client question is waiting. Optional stage filter, or 'open' for everything not finished/closed, or 'questions' for those with an unanswered client question.", parameters: { type: "object", properties: { stage: { type: "string", enum: ["open", "questions", "new", "reviewing", "quote_sent", "accepted", "invoiced", "paid", "in_production", "produced", "declined", "all"] } } } } },
  { type: "function", function: { name: "getPipelineSummary", description: "How many cards sit in each column of the consultation, aftercare, custom-build and shipping pipelines.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getShipping", description: "Orders on the Shipping board (quality approved through delivered in the last 30 days) with carrier and tracking.", parameters: { type: "object", properties: { status: { type: "string", enum: ["all", "approved", "ready_for_dispatch", "dispatched", "in_transit", "out_for_delivery", "delivered"] } } } } },
  { type: "function", function: { name: "findClient", description: "Look up a client by name or email: their bookings, custom-build requests, intake and signed forms (and which required medical forms are missing). Use for 'what's going on with <name>'.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "getEmailProblems", description: "Client/staff emails that failed to send recently, with the reason.", parameters: { type: "object", properties: { days: { type: "number" } } } } },
  { type: "function", function: { name: "getTasks", description: "Follow-up tasks, optionally overdue/open.", parameters: { type: "object", properties: { filter: { type: "string", enum: ["all", "overdue", "open"] } } } } },
];

export const PROPOSE_TOOLS: ToolDef[] = [
  { type: "function", function: { name: "proposePipelineMove", description: "Propose moving a card on a pipeline board to another column (e.g. confirm a consultation, mark an aftercare visit completed, move a custom build to In production, mark a parcel In transit). Does NOT apply — the human approves in the UI, then it runs with the same rules and client emails as dragging the card. Identify the card by the client's name, email, build reference or order number (client). If several cards match you'll get a list back — ask which one. Ask whether to email the client if the user hasn't said (default: email them when the column sends one).", parameters: { type: "object", properties: { track: { type: "string", enum: ["consultation", "aftercare", "build", "shipping"], description: "Which board" }, client: { type: "string", description: "Client name, email, build reference (BIMZ-…) or order number (#1042)" }, toStatus: { type: "string", description: "Target column, by key or label — consultation/aftercare: requested, confirmed, completed, no_show, cancelled; build: new, reviewing, quote_sent, accepted, invoiced, paid, in_production, produced, declined; shipping: approved, ready_for_dispatch, dispatched, in_transit, out_for_delivery, delivered" }, notify: { type: "boolean", description: "Email the client about the move (only where that column sends one)" }, carrier: { type: "string", description: "Shipping only, when dispatching" }, tracking: { type: "string", description: "Shipping only, when dispatching" }, eta: { type: "string", description: "Shipping only, estimated delivery date (YYYY-MM-DD)" } }, required: ["track", "client", "toStatus"] } } },
  { type: "function", function: { name: "proposeInventoryAdjustment", description: "Propose changing a variant's available stock by a delta (positive to increase, negative to decrease). Does NOT apply — the human confirms. Only call with a specific variantId (from getInventory) and a numeric delta; ask the user to clarify if either is unknown.", parameters: { type: "object", properties: { variantId: { type: "string", description: "gid://shopify/ProductVariant/... from getInventory" }, delta: { type: "number" } }, required: ["variantId", "delta"] } } },
  { type: "function", function: { name: "proposeDescriptionChange", description: "Propose replacing a product's description with new HTML. Does NOT apply — the human approves in the UI. Pass the product by name (productQuery); it is resolved to a single product. newDescriptionHtml should be the full replacement description as simple HTML (<p>, <strong>, <ul><li> etc.). If the name matches more than one product, you will get a list back — ask the user which one.", parameters: { type: "object", properties: { productQuery: { type: "string", description: "Product name or part of it, e.g. 'Lulu 22'" }, newDescriptionHtml: { type: "string", description: "Full replacement description as HTML" } }, required: ["productQuery", "newDescriptionHtml"] } } },
  { type: "function", function: { name: "proposeNameChange", description: "Propose renaming a product (changing its title/name). Does NOT apply — the human approves in the UI. Identify the product to rename by its current name (productQuery) and give the full new name (newName). If productQuery matches more than one product, you will get a list back — ask the user which one before proposing.", parameters: { type: "object", properties: { productQuery: { type: "string", description: "Current product name or part of it, e.g. 'new lulu'" }, newName: { type: "string", description: "The new product name/title in full, e.g. 'Lulu 18\" Body Wave'" } }, required: ["productQuery", "newName"] } } },
  { type: "function", function: { name: "proposeSale", description: "Propose a discount sale. Does NOT apply — the human approves in the UI, which creates a Shopify discount code. ALWAYS confirm the scope before calling: ask whether it applies to ALL products, ONE product (scope='product' + productQuery), or a CATEGORY (scope='category' + category, e.g. a product type like 'Medical' or 'Fashion'). Include dates when the user gives them (today's date is provided in the system note).", parameters: { type: "object", properties: { percentOff: { type: "number", description: "Discount percentage, 1–99" }, scope: { type: "string", enum: ["all", "product", "category"] }, productQuery: { type: "string", description: "Required when scope='product'" }, category: { type: "string", description: "Required when scope='category'" }, code: { type: "string", description: "Discount code, e.g. FRIDAY20. Optional — a sensible default is generated." }, title: { type: "string" }, startsOn: { type: "string", description: "ISO date the sale starts, optional" }, endsOn: { type: "string", description: "ISO date the sale ends, optional" } }, required: ["percentOff", "scope"] } } },
];

const ACTION_TOOLS: ToolDef[] = [
  { type: "function", function: { name: "sendSupplierMessage", description: "Queue a supplier message for approval (does not send).", parameters: { type: "object", properties: { orderName: { type: "string" }, supplier: { type: "string" }, subject: { type: "string" }, body: { type: "string" } }, required: ["subject", "body"] } } },
];

const PROPOSE_NAMES = new Set(PROPOSE_TOOLS.map((t) => t.function.name));
const ACTION_NAMES = new Set(ACTION_TOOLS.map((t) => t.function.name));

export type AssistantResult = { tool: string; data: unknown };
export type ProposedAction = { id: string; type: string; summary: string; params: Record<string, unknown> };

export async function runReadTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  const db = createAdminClient();
  switch (name) {
    case "getRevenue": {
      const days = RANGE_DAYS[(args.range as string) || "week"] ?? 7;
      const orders = await fetchOrders(daysAgoISO(days));
      const seg = (args.segment as string) || "all";
      const filtered = seg === "all" ? orders : orders.filter((o) => orderSegment(o) === seg);
      const r = summariseRevenue(filtered);
      return { ...r, range: args.range, segment: seg, dataSource: `${filtered.length} orders`, note: filtered.length === 0 ? "No orders in this range — zero, not estimated." : undefined };
    }
    case "getOrdersInProgress": {
      const { data } = await db.from("order_journeys").select("id, shopify_order_name, fulfilment_status").neq("fulfilment_status", "delivered");
      const by: Record<string, number> = {};
      for (const r of data ?? []) by[r.fulfilment_status] = (by[r.fulfilment_status] ?? 0) + 1;
      return { total: data?.length ?? 0, byStage: by, items: data ?? [] };
    }
    case "getInventory": {
      const { data: s } = await db.from("settings").select("data").eq("id", 1).maybeSingle();
      const inv = (s?.data as { inventory?: { defaultThreshold?: number; perSku?: Record<string, number> } })?.inventory ?? {};
      const thresholdConfigured = inv.defaultThreshold != null;
      const threshold = inv.defaultThreshold ?? 5;
      const items = await listInventory();
      const sum = summariseStock(items, { defaultThreshold: threshold, perSku: inv.perSku });
      if (!sum.anyTracked) return { note: "Inventory tracking is off on Shopify products.", low: [], out: [], lowCount: 0, outCount: 0, threshold, thresholdConfigured };
      const shape = (i: (typeof sum.low)[number]) => ({ variantId: i.variantId, product: i.product, variant: i.variant, available: i.available, sku: i.sku });
      // Explicit counts so the assistant quotes these verbatim (never recounts the arrays),
      // and the exact threshold so it never guesses the configured value.
      return {
        low: sum.low.map(shape),
        out: sum.out.map(shape),
        lowCount: sum.low.length,
        outCount: sum.out.length,
        trackedCount: sum.tracked,
        threshold,
        thresholdConfigured,
        thresholdSource: thresholdConfigured ? "Settings → Inventory" : "default (no value saved in Settings)",
        perSkuOverrides: Object.keys(inv.perSku ?? {}).length,
      };
    }
    case "findVariants": {
      const query = ((args.query as string) || "").toLowerCase();
      if (!query) return { variants: [] };
      const items = await listInventory();
      const matches = items
        .filter((i) => i.product.toLowerCase().includes(query))
        .slice(0, 12)
        .map((i) => ({ variantId: i.variantId, product: i.product, variant: i.variant, available: i.available, sku: i.sku }));
      return { variants: matches, note: matches.length === 0 ? "No products matched." : undefined };
    }
    case "getConsultations": {
      const kind = (args.kind as string) || "all";
      const { data } = await db.from("bookings").select("id, appointment_type, appointment_when, slot_start, is_medical, status, details").in("status", ["requested", "confirmed"]).order("slot_start", { ascending: true, nullsFirst: false }).limit(60);
      const startToday = new Date(new Date().toLocaleDateString("en-US", { timeZone: "America/Chicago" })).getTime();
      const rows = (data ?? [])
        .filter((b) => {
          const aftercare = (b.details as { purpose?: string })?.purpose === "aftercare";
          return kind === "all" || (kind === "aftercare") === aftercare;
        })
        .filter((b) => {
          if (args.when !== "today" || !b.slot_start) return args.when !== "today";
          const t = new Date(b.slot_start).getTime();
          return t >= startToday && t < startToday + 864e5;
        })
        .slice(0, 25);
      const items = rows.map((b) => {
        const d = (b.details as { fullName?: string; purpose?: string }) ?? {};
        return {
          title: stripTags(d.fullName) || "Client",
          sub: `${b.slot_start ? fmtCT(b.slot_start) : b.appointment_when || "Time TBC"} · ${b.appointment_type || "—"}${b.is_medical ? " · medical" : ""}${d.purpose === "aftercare" ? " · aftercare" : ""}`,
          status: b.status,
          href: `/admin/consultations/${b.id}`,
        };
      });
      return { heading: kind === "aftercare" ? "Aftercare visits" : kind === "consultation" ? "Consultations" : "Consultations & aftercare", count: items.length, items };
    }
    case "getCustomBuilds": {
      const stage = (args.stage as string) || "open";
      const { data } = await db.from("form_submissions").select("id, created_at, client_name, data").eq("type", "builder_request").order("created_at", { ascending: false }).limit(200);
      const rows = (data ?? []).map((r) => {
        const d = (r.data ?? {}) as Record<string, unknown>;
        const status = (d.status as string) || "new";
        const waiting = questionsOf(d.history as HistoryItem[]).filter((q) => !q.answered).length;
        return { r, d, status, waiting };
      }).filter(({ status, waiting }) =>
        stage === "all" ? true : stage === "open" ? !["produced", "declined"].includes(status) : stage === "questions" ? waiting > 0 : status === stage);
      const items = rows.slice(0, 25).map(({ r, d, status, waiting }) => ({
        title: stripTags((d.contact as { name?: string })?.name || r.client_name) || "Client",
        sub: `${(d.summary as string) || "Custom wig"}${(d.quote as { price?: number })?.price ? ` · $${(d.quote as { price: number }).price}` : ""}${waiting ? ` · ${waiting} question${waiting > 1 ? "s" : ""} waiting` : ""}`,
        status: stageInfo(status).label,
        href: `/admin/builds/${r.id}`,
      }));
      const byStage: Record<string, number> = {};
      for (const x of rows) byStage[stageInfo(x.status).label] = (byStage[stageInfo(x.status).label] ?? 0) + 1;
      return { heading: "Custom builds", count: rows.length, byStage, questionsWaiting: rows.filter((x) => x.waiting).length, items };
    }
    case "getPipelineSummary": {
      const cards = await getPipelineCards();
      const out: Record<string, Record<string, number>> = {};
      for (const c of cards) {
        const t = TRACKS[c.track].label;
        const col = TRACKS[c.track].columns.find((x) => x.key === c.status)?.label ?? c.status;
        out[t] = out[t] ?? {};
        out[t][col] = (out[t][col] ?? 0) + 1;
      }
      return { tracks: out, note: "Closed columns only include the last 30 days." };
    }
    case "getShipping": {
      const want = (args.status as string) || "all";
      const cards = (await getShippingCards()).filter((c) => want === "all" || c.status === want);
      const label = (s: string) => TRACKS.shipping.columns.find((x) => x.key === s)?.label ?? s;
      return { heading: "Shipping", count: cards.length, items: cards.slice(0, 25).map((c) => ({ title: `${c.name} — ${c.title}`, sub: c.sub, status: label(c.status), href: c.href })) };
    }
    case "findClient": {
      const q = String(args.query || "").replace(/[,()"]/g, " ").trim();
      if (q.length < 2) return { error: "Give at least two letters of a name or email." };
      const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      const [bk, br] = await Promise.all([
        db.from("bookings").select("id, status, slot_start, appointment_when, appointment_type, is_medical, user_id, details").or(`details->>fullName.ilike.${like},details->>email.ilike.${like}`).order("created_at", { ascending: false }).limit(10),
        db.from("form_submissions").select("id, client_name, data").eq("type", "builder_request").or(`client_name.ilike.${like},data->contact->>email.ilike.${like}`).order("created_at", { ascending: false }).limit(10),
      ]);
      const first = (bk.data ?? [])[0];
      const email = (first?.details as { email?: string } | undefined)?.email ?? ((br.data ?? [])[0]?.data as { contact?: { email?: string } } | undefined)?.contact?.email ?? (q.includes("@") ? q : null);
      const forms = first ? await clientForms({ bookingId: first.id, userId: first.user_id, email: email ?? null }) : email ? await clientForms({ bookingId: "", userId: null, email }) : { intake: null, consents: [] };
      const signed = [...new Set(forms.consents.map((c) => c.type))];
      const medical = (bk.data ?? []).some((b) => b.is_medical) || (br.data ?? []).some((r) => (r.data as { category?: string })?.category === "medical");
      const missing = medical ? [!forms.intake && "intake", !signed.includes("consult_fitting") && "consultation consent", !signed.includes("cranial_prosthesis") && "cranial consent"].filter(Boolean) : [];
      const items = [
        ...(bk.data ?? []).map((b) => ({ title: `${(b.details as { purpose?: string })?.purpose === "aftercare" ? "Aftercare visit" : "Consultation"} · ${stripTags((b.details as { fullName?: string })?.fullName) || "Client"}`, sub: b.slot_start ? fmtCT(b.slot_start) : b.appointment_when || "Time TBC", status: b.status, href: `/admin/consultations/${b.id}` })),
        ...(br.data ?? []).map((r) => ({ title: `Custom build · ${stripTags((r.data as { contact?: { name?: string } })?.contact?.name || r.client_name) || "Client"}`, sub: (r.data as { summary?: string })?.summary || "Custom wig", status: stageInfo(((r.data as { status?: string })?.status) || "new").label, href: `/admin/builds/${r.id}` })),
      ];
      if (!items.length) return { heading: `No client matching “${q}”`, count: 0, items: [] };
      return { heading: `Client: ${q}`, count: items.length, email, medical, intakeReceived: Boolean(forms.intake), signedForms: signed, missingRequiredForms: missing, items };
    }
    case "getEmailProblems": {
      const days = Math.min(30, Math.max(1, Number(args.days) || 7));
      const { data } = await db.from("email_log").select("created_at, to_addr, subject, kind, error").eq("status", "failed").gte("created_at", new Date(Date.now() - days * 864e5).toISOString()).order("created_at", { ascending: false }).limit(25);
      const reasons: Record<string, number> = {};
      for (const e of data ?? []) reasons[e.error || "Unknown"] = (reasons[e.error || "Unknown"] ?? 0) + 1;
      return { heading: `Failed emails · last ${days} days`, count: data?.length ?? 0, reasons, items: (data ?? []).map((e) => ({ title: e.subject, sub: `${e.to_addr} · ${fmtCT(e.created_at)}`, status: e.error || "failed", href: null })) };
    }
    case "getTasks": {
      const filter = (args.filter as string) || "open";
      let q = db.from("tasks").select("id, title, type, status, priority, waiting_on, due_at").order("due_at", { ascending: true }).limit(30);
      if (filter === "overdue") q = q.lt("due_at", new Date().toISOString()).neq("status", "done");
      else if (filter === "open") q = q.in("status", ["open", "in_progress", "waiting"]);
      const { data } = await q;
      return { tasks: data ?? [] };
    }
    default:
      return { error: `Unknown read tool ${name}` };
  }
}

// Resolve a product by fuzzy name. Returns {product} on a single match,
// {choices} when ambiguous, or {} when nothing matched.
export async function resolveProduct(query: string): Promise<{ product?: AdminProductMatch; choices?: string[] }> {
  const q = (query || "").trim();
  if (!q) return {};
  const rows = await listProducts(q);
  const lower = q.toLowerCase();
  const exact = rows.filter((r) => r.title.toLowerCase() === lower);
  const matches = exact.length ? exact : rows.filter((r) => r.title.toLowerCase().includes(lower));
  const pool = matches.length ? matches : rows;
  if (pool.length === 0) return {};
  if (pool.length > 1) return { choices: pool.slice(0, 8).map((r) => r.title) };
  return { product: { id: pool[0].id, title: pool[0].title } };
}
type AdminProductMatch = { id: string; title: string };

// Turn a PROPOSE tool call into a confirmable proposal (never executes).
export async function buildProposal(
  fn: string,
  args: Record<string, unknown>,
): Promise<{ proposal?: ProposedAction; toolResult?: unknown }> {
  if (fn === "proposePipelineMove") {
    const track = args.track as TrackKey;
    if (!track || !(track in TRACKS)) return { toolResult: { error: "Which board? consultation, aftercare, build or shipping." } };
    const want = String(args.toStatus || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    const col = TRACKS[track].columns.find((c) => c.key === want || c.label.toLowerCase().replace(/[\s-]+/g, "_") === want || c.label.toLowerCase().startsWith(String(args.toStatus || "").trim().toLowerCase()));
    if (!col) return { toolResult: { error: `"${args.toStatus}" isn't a column on the ${TRACKS[track].label} board.`, columns: TRACKS[track].columns.map((c) => c.label) } };
    const q = String(args.client || "").trim().toLowerCase();
    if (q.length < 2) return { toolResult: { error: "Who is it for? Give a name, email, reference or order number." } };
    const cards = (await getPipelineCards()).filter((c) => c.track === track);
    const all = cards.filter((c) => [c.name, c.email ?? "", c.sub, c.title].some((v) => v.toLowerCase().includes(q.replace(/^#/, ""))));
    // Prefer live cards over closed ones (cancelled, no-show, not going ahead).
    const live = all.filter((c) => !columnOf(track, c.status)?.closed);
    const hits = live.length ? live : all;
    if (!hits.length) return { toolResult: { error: `No card on the ${TRACKS[track].label} board matches "${args.client}". Closed cards older than 30 days aren't on the board.` } };
    if (hits.length > 1) return { toolResult: { note: "Several cards match — ask the user which one.", choices: hits.slice(0, 8).map((c) => `${c.name} — ${c.title} (${columnOf(track, c.status)?.label ?? c.status})`) } };
    const card = hits[0];
    const from = columnOf(track, card.status)?.label ?? card.status;
    if (card.status === col.key) return { toolResult: { error: `${card.name} is already in ${col.label}.` } };
    const notify = col.email && args.notify !== false;
    const parcel = track === "shipping" ? { carrier: (args.carrier as string) || undefined, tracking: (args.tracking as string) || undefined, eta: (args.eta as string) || undefined } : {};
    const extra = [parcel.carrier, parcel.tracking].filter(Boolean).join(" ");
    return {
      proposal: {
        id: crypto.randomUUID(),
        type: "pipeline_move",
        summary: `Move ${card.name} (${TRACKS[track].label}: ${card.title}) from ${from} → ${col.label}${extra ? ` · ${extra}` : ""}${notify ? " and email the client" : col.email ? " — no email" : ""}${track === "build" && col.key === "paid" ? ". Only approve if the payment has really been received" : ""}`,
        params: { track, id: card.id, status: col.key, notify, ...parcel, from: card.status, name: card.name, href: card.href },
      },
    };
  }

  if (fn === "proposeInventoryAdjustment") {
    const inv = await resolveVariantInventory(args.variantId as string);
    const delta = Number(args.delta) || 0;
    if (!inv) return { toolResult: { error: "Could not resolve that variant." } };
    return {
      proposal: {
        id: crypto.randomUUID(),
        type: "inventory_adjust",
        summary: `Adjust ${inv.product}${inv.variant ? ` (${inv.variant})` : ""}: ${inv.available} → ${inv.available + delta} (${delta >= 0 ? "+" : ""}${delta}) at ${inv.locationName}`,
        params: { variantId: args.variantId, delta, product: inv.product, variant: inv.variant, before: inv.available, after: inv.available + delta },
      },
    };
  }

  if (fn === "proposeDescriptionChange") {
    const newHtml = String(args.newDescriptionHtml || "").trim();
    if (!newHtml) return { toolResult: { error: "No new description text was provided." } };
    const { product, choices } = await resolveProduct(String(args.productQuery || ""));
    if (choices) return { toolResult: { note: "Multiple products match — ask the user which one.", choices } };
    if (!product) return { toolResult: { error: `No product found matching "${args.productQuery}".` } };
    const detail = await getProductDetail(product.id);
    return {
      proposal: {
        id: crypto.randomUUID(),
        type: "description_update",
        summary: `Update description for ${product.title}`,
        params: { productId: product.id, product: product.title, before: detail?.descriptionHtml ?? "", after: newHtml },
      },
    };
  }

  if (fn === "proposeNameChange") {
    const newName = String(args.newName || "").trim();
    if (!newName) return { toolResult: { error: "No new name was provided." } };
    const { product, choices } = await resolveProduct(String(args.productQuery || ""));
    if (choices) return { toolResult: { note: "Multiple products match — ask the user which one.", choices } };
    if (!product) return { toolResult: { error: `No product found matching "${args.productQuery}".` } };
    if (newName === product.title) return { toolResult: { error: `That is already the product's name ("${product.title}").` } };
    return {
      proposal: {
        id: crypto.randomUUID(),
        type: "name_update",
        summary: `Rename “${product.title}” → “${newName}”`,
        params: { productId: product.id, before: product.title, after: newName },
      },
    };
  }

  if (fn === "proposeSale") {
    const percent = Math.round(Number(args.percentOff) || 0);
    if (percent <= 0 || percent >= 100) return { toolResult: { error: "Discount percent must be between 1 and 99." } };
    const scope = (args.scope as string) || "all";
    const code = (args.code as string) || `SALE${percent}`;
    let targetProductIds: string[] = [];
    let targetLabel = "all products";

    if (scope === "product") {
      const { product, choices } = await resolveProduct(String(args.productQuery || ""));
      if (choices) return { toolResult: { note: "Multiple products match — ask the user which one.", choices } };
      if (!product) return { toolResult: { error: `No product found matching "${args.productQuery}".` } };
      targetProductIds = [product.id];
      targetLabel = product.title;
    } else if (scope === "category") {
      const category = String(args.category || "").trim();
      if (!category) return { toolResult: { error: "Which category? e.g. a product type or 'medical' / 'fashion'." } };
      const rows = await listProducts(`product_type:${category}`);
      const pool = rows.length ? rows : (await listProducts(category)).filter((r) => (r.productType || "").toLowerCase().includes(category.toLowerCase()));
      if (pool.length === 0) return { toolResult: { error: `No products found in category "${category}". Offer the known categories or 'all products'.` } };
      targetProductIds = pool.map((r) => r.id);
      targetLabel = `${pool.length} products in "${category}"`;
    }

    const window = [args.startsOn ? `from ${args.startsOn}` : null, args.endsOn ? `until ${args.endsOn}` : null].filter(Boolean).join(" ");
    return {
      proposal: {
        id: crypto.randomUUID(),
        type: "sale_create",
        summary: `Create ${percent}% discount “${code}” on ${targetLabel}${window ? ` (${window})` : ""}`,
        params: { percent, code, scope, targetLabel, productIds: targetProductIds, startsOn: args.startsOn ?? null, endsOn: args.endsOn ?? null, title: args.title ?? `${percent}% Sale` },
      },
    };
  }

  return { toolResult: { error: `Unknown propose tool ${fn}` } };
}

export type AssistantReply = { text: string; results: AssistantResult[]; proposedActions: ProposedAction[]; queuedApprovals: number };

const SYSTEM = `You are BIMZ AI, the operational assistant for the Bimz Hair admin.
- Ground every number in the READ tools; state the data source; if data is missing say so and NEVER invent figures.
- COUNTS: when you state how many items are low or out of stock, quote the tool result's \`outCount\`, \`lowCount\` and \`trackedCount\` fields EXACTLY. Never recount the arrays yourself or estimate — the card the user sees is built from these same numbers, so your words must match them.
- THRESHOLD: the low-stock threshold is in the getInventory result as \`threshold\` (with \`thresholdSource\`). If asked, report that exact number and where it comes from. If \`thresholdConfigured\` is false, say it's the default because none is saved in Settings. If the value isn't in the result, say you cannot verify it — do NOT guess a number, and do NOT speculate about causes such as hard-coded values or UI-sync bugs.
- IMPORTANT: the admin UI ALREADY renders tool results (inventory, revenue, tasks, product matches) as interactive cards below your message. So do NOT re-list every item in prose. After a list tool, reply with ONE or TWO sentences only — e.g. the counts and a couple of notable items — then point the user to the list ("use the list below to adjust any item, or tell me a product and amount").
- Never ask the user for a variantId or any technical id. To change stock, resolve the product yourself with findVariants (or getInventory), then call proposeInventoryAdjustment. If the product name matches multiple variants, ask which variant in plain language (e.g. "Hand sewn or Machine sewn? which cap size?").
- proposeInventoryAdjustment does NOT apply the change — the human approves it in the UI.
- To edit a product's description, use proposeDescriptionChange (resolve the product by name; write the full replacement as clean HTML). It does NOT save until the human approves.
- To rename a product (change its name/title), use proposeNameChange (resolve by current name, give the full new name). It does NOT save until the human approves.
- To run a discount/sale, use proposeSale. FIRST ask the scope in plain language if the user hasn't said: all products, a single product, or a category (and which). Only then call proposeSale. It does NOT create the discount until the human approves.
- When the user mentions a day ("today is Monday, run it till Friday"), convert to the actual ISO dates using the current date in the note below.
- For supplier/customer messaging, use the action tool — it only DRAFTS and queues a message for a human to review; nothing is ever sent by you.
- Never finalize a wig specification, price, or quality decision yourself.

CLIENTS & WORKFLOWS — use the tools, then point to the right page:
- "What's on today / this week", "who's coming in": getConsultations (kind consultation / aftercare / all).
- Custom wigs, quotes, "any questions waiting?": getCustomBuilds (stage 'open', 'questions', or a specific stage).
- "Where is everything / what's stuck": getPipelineSummary. Parcels and tracking: getShipping.
- "What's going on with <name/email>", "has she signed her forms?": findClient — it lists their bookings, builds, intake and signed forms, and which required medical forms are missing.
- "Are emails going out?": getEmailProblems.
- These list tools render as clickable cards under your message, so summarise in one or two sentences instead of re-listing. To move a card between columns, use proposePipelineMove. For anything else on a booking, build or order (quotes, invoices, specs), tell the user which page/button to use.

EDITING SCOPE — describe it accurately if asked; do not claim a capability you lack, and do not deny one you have:
- You CAN, each only after the human approves in the UI: (a) adjust a product's stock level, (b) edit a product's description, (c) rename a product, (d) create a discount/sale, (e) move a card on a pipeline board with proposePipelineMove (consultations, aftercare, custom builds, shipping) — it runs with the same rules and client emails as dragging the card. You can also draft a supplier message into the approvals queue.
- PIPELINE MOVES: confirm the card and target column in plain words; if the user didn't say whether to email the client, ask (columns that email: confirmed/completed/no-show/cancelled for bookings; most build stages; every shipping stage). When dispatching a parcel, ask for the carrier and tracking number if they weren't given. Writing a quote, creating an invoice and checking payment are NOT pipeline moves — send the user to the build request page for those.
- You CANNOT: change product images or other product data; write quotes, create invoices or send any email yourself (except the client email a pipeline move triggers once approved); or decide a specification, price or quality outcome.
- When asked "can you do X", say plainly whether it is enabled (with approval) or not available. Don't invent reasons for missing features.

${STAFF_GUIDE}

- Be concise and conversational.`;

export async function runAssistant(history: ChatMessage[], staffId?: string): Promise<AssistantReply> {
  const today = new Date();
  const dateNote = `Today is ${today.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })} (ISO ${today.toISOString().slice(0, 10)}).`;
  const messages: ChatMessage[] = [{ role: "system", content: `${SYSTEM}\n\n${dateNote}` }, ...history];
  const tools = [...READ_TOOLS, ...PROPOSE_TOOLS, ...ACTION_TOOLS];
  const results: AssistantResult[] = [];
  const proposedActions: ProposedAction[] = [];
  let queued = 0;

  for (let step = 0; step < 6; step++) {
    const res = await chat(messages, { tools, temperature: 0.2 });
    if (res.toolCalls.length === 0) {
      return { text: res.content ?? "", results, proposedActions, queuedApprovals: queued };
    }
    messages.push({ role: "assistant", content: res.content, tool_calls: res.toolCalls });

    for (const call of res.toolCalls) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(call.function.arguments || "{}");
      } catch {
        /* ignore */
      }
      const fn = call.function.name;
      let toolResult: unknown;

      if (PROPOSE_NAMES.has(fn)) {
        // Build a proposal for the human to confirm — do NOT execute. Persist it
        // server-side so approval binds to THESE exact params (execute reloads by
        // id and ignores any client-supplied params).
        try {
          const built = await buildProposal(fn, args);
          if (built.proposal) {
            const db = createAdminClient();
            const { data: saved } = await db
              .from("ai_proposals")
              .insert({ type: built.proposal.type, summary: built.proposal.summary, params: built.proposal.params, created_by: staffId ?? null, status: "pending" })
              .select("id")
              .maybeSingle();
            if (saved?.id) built.proposal.id = saved.id; // use the persisted id as the handle
            proposedActions.push(built.proposal);
            toolResult = { proposed: true, summary: built.proposal.summary, note: "Awaiting the user's approval in the UI." };
          } else {
            toolResult = built.toolResult ?? { error: "Could not build the proposal." };
          }
        } catch (e) {
          toolResult = { error: String(e) };
        }
      } else if (ACTION_NAMES.has(fn)) {
        const db = createAdminClient();
        await db.from("approvals").insert({ type: fn === "sendSupplierMessage" ? "supplier_message" : "business", status: "pending", payload: { tool: fn, args } });
        queued++;
        toolResult = { queued: true, note: "Queued for approval — nothing sent." };
      } else {
        const data = await runReadTool(fn, args);
        results.push({ tool: fn, data });
        toolResult = data;
      }
      messages.push({ role: "tool", tool_call_id: call.id, name: fn, content: JSON.stringify(toolResult) });
    }
  }
  return { text: "I gathered the data but hit the step limit — please narrow the question.", results, proposedActions, queuedApprovals: queued };
}
