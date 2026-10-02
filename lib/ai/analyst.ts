import "server-only";
import { chat, chatJSON, type ChatMessage, type ToolDef } from "./textEngine";
import * as A from "@/lib/admin/analytics";

// BIMZ AI analyst: interprets a plain-language analytics question, fetches the
// relevant REAL dataset(s) via tools, then returns a narrative + a chart spec
// (+ which chart types make sense) so the UI can render text-left / chart-right.

export type ChartSpec = {
  title: string;
  type: "bar" | "line" | "donut" | "table";
  labels: string[];
  series: { name: string; values: number[] }[];
  unit?: string;
};
export type AnalysisResult = {
  narrative: string;
  helper: string;
  chart: ChartSpec;
  availableTypes: ("bar" | "line" | "donut" | "table")[];
  note?: string;
};

// Each tool maps to an analytics function. Kept compact; all READ-only + grounded.
const TOOLS: ToolDef[] = [
  { type: "function", function: { name: "getRevenueSeries", description: "Net sales over time (weekly buckets).", parameters: { type: "object", properties: { days: { type: "number" } } } } },
  { type: "function", function: { name: "getRevenueBreakdown", description: "Revenue split by category (medical/fashion), productType, or priceSource.", parameters: { type: "object", properties: { days: { type: "number" }, by: { type: "string", enum: ["category", "productType", "priceSource"] } }, required: ["by"] } } },
  { type: "function", function: { name: "getRevenueSummary", description: "Gross, discounts, refunds, net for a period.", parameters: { type: "object", properties: { days: { type: "number" } } } } },
  { type: "function", function: { name: "getTopProducts", description: "Top products by revenue or units.", parameters: { type: "object", properties: { days: { type: "number" }, metric: { type: "string", enum: ["revenue", "units"] } } } } },
  { type: "function", function: { name: "getOrdersFunnel", description: "Order journeys grouped by fulfilment stage.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getQuality", description: "Quality check outcomes (approved/rework/rejected).", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getCycleTimes", description: "Average order-to-delivery time in days.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getConsultationsFunnel", description: "Consultations by status (requested/confirmed/completed/cancelled/no-show).", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getConsultationConversion", description: "Funnel: consultations -> specs confirmed -> orders.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getCustomerStats", description: "One-time vs returning customers.", parameters: { type: "object", properties: { days: { type: "number" } } } } },
  { type: "function", function: { name: "getCustomerAcquisition", description: "New accounts per week.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getVariantShare", description: "Share of variant construction types (hand/machine sewn etc).", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getInventorySummary", description: "Healthy vs low vs out-of-stock variants.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getInventoryAdjustments", description: "Recent stock adjustments.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getBuilderSelections", description: "Distribution of wig-builder selections by field (texture/colour/length).", parameters: { type: "object", properties: { field: { type: "string", enum: ["texture", "colour", "length"] } } } } },
  { type: "function", function: { name: "getAftercareStats", description: "Aftercare check-in outcomes / classifications.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getTasksBreakdown", description: "Tasks grouped by status/waiting_on/priority.", parameters: { type: "object", properties: { by: { type: "string", enum: ["status", "waiting_on", "priority"] } } } } },
  { type: "function", function: { name: "getApprovals", description: "Approval queue by status.", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "getAIActivity", description: "BIMZ AI / automation event counts.", parameters: { type: "object", properties: {} } } },
];

async function run(name: string, a: Record<string, unknown>): Promise<A.Dataset> {
  switch (name) {
    case "getRevenueSeries": return A.revenueSeries(Number(a.days) || 28);
    case "getRevenueBreakdown": return A.revenueBreakdown(Number(a.days) || 30, (a.by as "category") || "category");
    case "getRevenueSummary": return A.revenueSummary(Number(a.days) || 30);
    case "getTopProducts": return A.topProducts(Number(a.days) || 90, (a.metric as "revenue") || "revenue");
    case "getOrdersFunnel": return A.ordersFunnel();
    case "getQuality": return A.fulfilmentQuality();
    case "getCycleTimes": return A.cycleTimes();
    case "getConsultationsFunnel": return A.consultationsFunnel();
    case "getConsultationConversion": return A.consultationConversion();
    case "getCustomerStats": return A.customerStats(Number(a.days) || 90);
    case "getCustomerAcquisition": return A.customerAcquisition();
    case "getVariantShare": return A.variantOptionShare();
    case "getInventorySummary": return A.inventorySummary();
    case "getInventoryAdjustments": return A.inventoryAdjustments();
    case "getBuilderSelections": return A.builderSelections((a.field as "texture") || "texture");
    case "getAftercareStats": return A.aftercareStats();
    case "getTasksBreakdown": return A.tasksBreakdown((a.by as "status") || "status");
    case "getApprovals": return A.approvalsBreakdown();
    case "getAIActivity": return A.aiActivity();
    default: return { labels: [], series: [], note: `Unknown tool ${name}` };
  }
}

const SYSTEM = `You are BIMZ AI's data analyst for the Bimz Hair admin.
- Call the tool(s) needed to answer the question with REAL data. Never invent numbers.
- Then STOP calling tools and produce the final analysis.
- The chart's labels and values MUST come verbatim from the tool data. If the data is empty, say so honestly in the narrative and still return an empty chart.`;

export async function analyze(prompt: string): Promise<AnalysisResult> {
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: prompt },
  ];
  let lastNote: string | undefined;

  // Gather phase: let the model call data tools.
  for (let step = 0; step < 4; step++) {
    const res = await chat(messages, { tools: TOOLS, temperature: 0.2 });
    if (res.toolCalls.length === 0) break;
    messages.push({ role: "assistant", content: res.content, tool_calls: res.toolCalls });
    for (const call of res.toolCalls) {
      let args: Record<string, unknown> = {};
      try { args = JSON.parse(call.function.arguments || "{}"); } catch { /* ignore */ }
      const data = await run(call.function.name, args);
      lastNote = data.note;
      messages.push({ role: "tool", tool_call_id: call.id, name: call.function.name, content: JSON.stringify(data) });
    }
  }

  // Synthesis phase: force a structured chart + narrative from the gathered data.
  const synth = await chatJSON<AnalysisResult>(
    `${SYSTEM}\nReturn ONLY JSON: {"narrative": string (2-4 sentences explaining what the chart shows and any insight), "helper": string (one sentence on how to read this chart), "chart": {"title": string, "type": "bar"|"line"|"donut"|"table", "labels": string[], "series": [{"name": string, "values": number[]}], "unit": string}, "availableTypes": array}.
availableTypes RULES — offer every representation that fits so the user can switch:
- ALWAYS include "table".
- If the data is a composition / parts-of-a-whole (e.g. category split, status breakdown, share), include "donut" and "bar".
- If the data is a time series (weeks/months), include "line" and "bar".
- Otherwise include "bar".
Pick "type" as the best DEFAULT (donut for composition, line for time series, else bar). Use ONLY numbers from the tool results in this conversation.`,
    JSON.stringify(messages.filter((m) => m.role === "tool").map((m) => ({ tool: m.name, data: m.content }))) + `\n\nUser question: ${prompt}`,
  );

  // Safety defaults.
  synth.chart = synth.chart || { title: prompt, type: "bar", labels: [], series: [], unit: "" };
  synth.availableTypes = synth.availableTypes?.length ? synth.availableTypes : ["bar", "table"];
  if (!synth.chart.labels?.length) synth.note = synth.note || lastNote || "No data for this query yet.";
  return synth;
}
