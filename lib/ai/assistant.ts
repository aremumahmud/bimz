import "server-only";
import crypto from "crypto";
import { chat, type ChatMessage, type ToolDef } from "./textEngine";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchOrders, summariseRevenue, orderSegment, daysAgoISO } from "@/lib/shopify/analytics";
import { listInventory, summariseStock, resolveVariantInventory } from "@/lib/shopify/inventory";

// BIMZ AI admin assistant (spec §14–16) — extended.
// READ tools run immediately and their data is returned as structured `results`
// the UI renders as clickable/actionable lists. PROPOSE tools never execute —
// they produce a `proposedAction` the human confirms (Approve) in the UI, which
// then calls /api/admin/ai/execute. Async ACTION tools go to the approvals queue.

const RANGE_DAYS: Record<string, number> = { week: 7, month: 30, quarter: 90, "6months": 180, year: 365 };

const READ_TOOLS: ToolDef[] = [
  { type: "function", function: { name: "getRevenue", description: "Revenue for a range, optional segment. Grounded in real Shopify orders.", parameters: { type: "object", properties: { range: { type: "string", enum: ["week", "month", "quarter", "6months", "year"] }, segment: { type: "string", enum: ["all", "medical", "fashion"] } }, required: ["range"] } } },
  { type: "function", function: { name: "getOrdersInProgress", description: "Active order journeys grouped by fulfilment stage.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getInventory", description: "Low-stock and out-of-stock items with variant ids (live Shopify vs thresholds).", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "findVariants", description: "Search products by name and return their variants with variantId and current available stock. Use this to find the variantId before proposing an inventory change for a named product.", parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } } },
  { type: "function", function: { name: "getConsultations", description: "Upcoming/today's consultations.", parameters: { type: "object", properties: { when: { type: "string", enum: ["today", "upcoming"] } } } } },
  { type: "function", function: { name: "getTasks", description: "Follow-up tasks, optionally overdue/open.", parameters: { type: "object", properties: { filter: { type: "string", enum: ["all", "overdue", "open"] } } } } },
];

const PROPOSE_TOOLS: ToolDef[] = [
  { type: "function", function: { name: "proposeInventoryAdjustment", description: "Propose changing a variant's available stock by a delta (positive to increase, negative to decrease). Does NOT apply — the human confirms. Only call with a specific variantId (from getInventory) and a numeric delta; ask the user to clarify if either is unknown.", parameters: { type: "object", properties: { variantId: { type: "string", description: "gid://shopify/ProductVariant/... from getInventory" }, delta: { type: "number" } }, required: ["variantId", "delta"] } } },
];

const ACTION_TOOLS: ToolDef[] = [
  { type: "function", function: { name: "sendSupplierMessage", description: "Queue a supplier message for approval (does not send).", parameters: { type: "object", properties: { orderName: { type: "string" }, supplier: { type: "string" }, subject: { type: "string" }, body: { type: "string" } }, required: ["subject", "body"] } } },
];

const PROPOSE_NAMES = new Set(PROPOSE_TOOLS.map((t) => t.function.name));
const ACTION_NAMES = new Set(ACTION_TOOLS.map((t) => t.function.name));

export type AssistantResult = { tool: string; data: unknown };
export type ProposedAction = { id: string; type: string; summary: string; params: Record<string, unknown> };

async function runReadTool(name: string, args: Record<string, unknown>): Promise<unknown> {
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
      const items = await listInventory();
      const sum = summariseStock(items, { defaultThreshold: inv.defaultThreshold ?? 5, perSku: inv.perSku });
      if (!sum.anyTracked) return { note: "Inventory tracking is off on Shopify products.", low: [], out: [] };
      const shape = (i: (typeof sum.low)[number]) => ({ variantId: i.variantId, product: i.product, variant: i.variant, available: i.available, sku: i.sku });
      return { low: sum.low.map(shape), out: sum.out.map(shape), trackedCount: sum.tracked };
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

export type AssistantReply = { text: string; results: AssistantResult[]; proposedActions: ProposedAction[]; queuedApprovals: number };

const SYSTEM = `You are BIMZ AI, the operational assistant for the Bimz Hair admin.
- Ground every number in the READ tools; state the data source; if data is missing say so and NEVER invent figures.
- IMPORTANT: the admin UI ALREADY renders tool results (inventory, revenue, tasks, product matches) as interactive cards below your message. So do NOT re-list every item in prose. After a list tool, reply with ONE or TWO sentences only — e.g. the counts and a couple of notable items — then point the user to the list ("use the list below to adjust any item, or tell me a product and amount").
- Never ask the user for a variantId or any technical id. To change stock, resolve the product yourself with findVariants (or getInventory), then call proposeInventoryAdjustment. If the product name matches multiple variants, ask which variant in plain language (e.g. "Hand sewn or Machine sewn? which cap size?").
- proposeInventoryAdjustment does NOT apply the change — the human approves it in the UI.
- For supplier/customer messaging, use the action tool (queues for approval; nothing sends).
- Never finalize a wig specification, price, or quality decision yourself.
- Be concise and conversational.`;

export async function runAssistant(history: ChatMessage[]): Promise<AssistantReply> {
  const messages: ChatMessage[] = [{ role: "system", content: SYSTEM }, ...history];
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
        // Build a proposal for the human to confirm — do NOT execute.
        try {
          const inv = await resolveVariantInventory(args.variantId as string);
          const delta = Number(args.delta) || 0;
          if (!inv) {
            toolResult = { error: "Could not resolve that variant." };
          } else {
            const p: ProposedAction = {
              id: crypto.randomUUID(),
              type: "inventory_adjust",
              summary: `Adjust ${inv.product}${inv.variant ? ` (${inv.variant})` : ""}: ${inv.available} → ${inv.available + delta} (${delta >= 0 ? "+" : ""}${delta}) at ${inv.locationName}`,
              params: { variantId: args.variantId, delta, product: inv.product, variant: inv.variant, before: inv.available, after: inv.available + delta },
            };
            proposedActions.push(p);
            toolResult = { proposed: true, summary: p.summary, note: "Awaiting the user's approval in the UI." };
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
