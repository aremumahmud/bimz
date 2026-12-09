import { NextResponse } from "next/server";
import { baseUrlFrom, CORS, SCOPE } from "@/lib/mcp/auth";

export const runtime = "nodejs";

/* Protected resource metadata (RFC 9728): the MCP endpoint and who issues its tokens. */
export async function GET(req: Request) {
  const base = baseUrlFrom(req);
  return NextResponse.json(
    { resource: `${base}/api/mcp`, authorization_servers: [base], scopes_supported: [SCOPE], bearer_methods_supported: ["header"], resource_name: "Bimz Hair admin" },
    { headers: CORS },
  );
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
