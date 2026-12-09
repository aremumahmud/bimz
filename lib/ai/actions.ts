import "server-only";
import { chatJSON } from "./textEngine";

// Journey AI actions (spec §6/§8/§17/§20). Each returns structured JSON that is
// stored as a draft/brief/task — never a committed decision. Humans approve.

export type ConsultationBrief = {
  summary: string;
  requested: string[];
  missingInfo: string[];
  questionsToConfirm: string[];
};

export async function prepareConsultationBrief(input: {
  customerName?: string;
  journeyType?: string;
  /** Saved builder design, if any. */
  preferences: Record<string, unknown>;
  /** Style answers only (intake, prep form, profile) — callers strip health and contact details. */
  answers?: Record<string, unknown>;
}): Promise<ConsultationBrief> {
  return chatJSON<ConsultationBrief>(
    `You are BIMZ AI preparing a consultation brief for a wig consultant. You do NOT finalize the specification — you only summarize, flag missing information, and suggest questions. Use only the information given; never invent details. "requested" lists what the client has asked for in short phrases (e.g. "Shoulder-length", "Natural black", "Glueless"). "missingInfo" lists what the consultant still needs to build the piece (cap size/measurement, texture, colour, length, density, construction/lace, attachment, budget, timing) that is NOT already answered. "questionsToConfirm" are gentle questions to ask at the visit. Return JSON: {summary, requested[], missingInfo[], questionsToConfirm[]}.`,
    `Customer: ${input.customerName ?? "Unknown"}\nJourney: ${input.journeyType ?? "Unknown"}\nSaved design: ${JSON.stringify(input.preferences)}\nWhat they told us: ${JSON.stringify(input.answers ?? {})}`,
  );
}

export type MissingInfo = { missing: string[]; inconsistencies: string[] };

export async function detectMissingInfo(input: {
  preferences: Record<string, unknown>;
  profile?: Record<string, unknown>;
}): Promise<MissingInfo> {
  return chatJSON<MissingInfo>(
    `You identify missing or inconsistent information needed to build a wig (size/cap measurement, texture, colour, length, density, construction, lace preference). Return JSON: {missing[], inconsistencies[]}. Do not invent requirements.`,
    JSON.stringify(input),
  );
}

export type SupplierDraft = { subject: string; body: string; reason: string };

export async function draftSupplierFollowup(input: {
  supplierName?: string;
  orderName?: string;
  spec?: Record<string, unknown>;
  context?: string;
}): Promise<SupplierDraft> {
  return chatJSON<SupplierDraft>(
    `You draft a polite, concise supplier follow-up email about a missing order confirmation. Return JSON: {subject, body, reason}. Do NOT send — this is a draft for human approval.`,
    JSON.stringify(input),
  );
}

export type ResponseClassification = {
  category: "positive" | "question" | "issue" | "complaint" | "maintenance_request" | "no_response";
  summary: string;
  suggestedAction: string;
};

export async function classifyCustomerResponse(message: string): Promise<ResponseClassification> {
  return chatJSON<ResponseClassification>(
    `Classify a customer's aftercare reply into one of: positive, question, issue, complaint, maintenance_request, no_response. Return JSON: {category, summary, suggestedAction}.`,
    message,
  );
}

export type NewsletterDraft = { subject: string; html: string; preview: string };

/** Draft a Bimz Hair newsletter from a topic/brief. Returns a subject + body HTML. */
export async function draftNewsletter(input: { topic: string; tone?: string; notes?: string }): Promise<NewsletterDraft> {
  return chatJSON<NewsletterDraft>(
    `You are BIMZ AI writing a short, warm email newsletter for Bimz Hair — a luxury human-hair wig studio (Frisco, Texas) offering fashion and medical/hair-loss pieces, custom builds and private consultations. Brand voice: calm, personal, reassuring, never pushy. Return JSON: {"subject": string (compelling, <=60 chars), "preview": string (preheader, <=90 chars), "html": string (clean body HTML using <p>, <h2>, <ul>, <a> only — no <html>/<head>/<style>; 120-220 words; end with a gentle call to action)}.`,
    `Topic: ${input.topic}\nTone: ${input.tone ?? "warm, personal"}\nNotes: ${input.notes ?? "none"}`,
  );
}

export type CostScenario = { explanation: string; current: number | null; projected: number | null };

export async function explainCostScenario(input: {
  netSales: number;
  directCosts: number;
  change: string;
}): Promise<CostScenario> {
  return chatJSON<CostScenario>(
    `You explain contribution scenarios. Contribution = Net Sales - Direct Costs. Never call it profit. Return JSON: {explanation, current, projected}. Use only the numbers given; if data is incomplete say so in explanation and use null.`,
    JSON.stringify(input),
  );
}
