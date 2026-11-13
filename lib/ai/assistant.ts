import "server-only";
import crypto from "crypto";
import { chat, type ChatMessage, type ToolDef } from "./textEngine";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchOrders, summariseRevenue, orderSegment, daysAgoISO } from "@/lib/shopify/analytics";
import { listInventory, summariseStock, resolveVariantInventory } from "@/lib/shopify/inventory";
import { listProducts, getProductDetail } from "@/lib/shopify/adminProducts";

// BIMZ AI admin assistant (spec §14–16) — extended.
// READ tools run immediately and their data is returned as structured `results`
// the UI renders as clickable/actionable lists. PROPOSE tools never execute —
// they produce a `proposedAction` the human confirms (Approve) in the UI, which
// then calls /api/admin/ai/execute. Async ACTION tools go to the approvals queue.

const RANGE_DAYS: Record<string, number> = { week: 7, month: 30, quarter: 90, "6months": 180, year: 365 };

export const READ_TOOLS: ToolDef[] = [
  { type: "function", function: { name: "getRevenue", description: "Revenue for a range, optional segment. Grounded in real Shopify orders.", parameters: { type: "object", properties: { range: { type: "string", enum: ["week", "month", "quarter", "6months", "year"] }, segment: { type: "string", enum: ["all", "medical", "fashion"] } }, required: ["range"] } } },
  { type: "function", function: { name: "getOrdersInProgress", description: "Active order journeys grouped by fulfilment stage.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getInventory", description: "Low-stock and out-of-stock items with variant ids (live Shopify vs thresholds).", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "findVariants", description: "Search products by name and return their variants with variantId and current available stock. Use this to find the variantId before proposing an inventory change for a named product.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "getConsultations", description: "Upcoming/today's consultations.", parameters: { type: "object", properties: { when: { type: "string", enum: ["today", "upcoming"] } } } } },
  { type: "function", function: { name: "getTasks", description: "Follow-up tasks, optionally overdue/open.", parameters: { type: "object", properties: { filter: { type: "string", enum: ["all", "overdue", "open"] } } } } },
];

export const PROPOSE_TOOLS: ToolDef[] = [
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
      const { data } = await db.from("bookings").select("id, appointment_type, appointment_when, is_medical, status, details").in("status", ["requested", "confirmed"]).order("created_at", { ascending: false }).limit(20);
      return { consultations: (data ?? []).map((b) => ({ id: b.id, name: (b.details as { fullName?: string })?.fullName ?? "Customer", when: b.appointment_when, type: b.appointment_type, medical: b.is_medical, status: b.status })) };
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
async function resolveProduct(query: string): Promise<{ product?: AdminProductMatch; choices?: string[] }> {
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

EDITING SCOPE (this release) — describe it accurately if asked; do not claim a capability you lack, and do not deny one you have:
- You CAN, each only after the human approves in the UI: (a) adjust a product's stock level, (b) edit a product's description, (c) create a discount/sale.
- You CANNOT yet (planned for a later release): edit product titles, images, or other product metadata; and you cannot send any email yourself — supplier/customer messages are draft-only, queued for a person to send.
- When asked "can you do X", say plainly whether it is enabled (with approval) or not yet available. Don't invent reasons for missing features.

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
