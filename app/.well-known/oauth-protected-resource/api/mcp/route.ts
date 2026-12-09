import { NextResponse } from "next/server";
import { baseUrlFrom, CORS, SCOPE } from "@/lib/mcp/auth";

export const runtime = "nodejs";

// Same metadata at the path-specific location some MCP clients look for.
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
