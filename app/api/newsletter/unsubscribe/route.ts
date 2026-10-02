import { unsubscribe } from "@/lib/newsletter";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  const ok = token ? await unsubscribe(token) : false;
  const body = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <body style="font:16px/1.6 Georgia,serif;color:#2a2233;max-width:460px;margin:12vh auto;padding:0 24px;text-align:center">
    <div style="font-size:20px;font-weight:600;margin-bottom:18px">Bimz Hair</div>
    ${ok
      ? "<h1 style='font-size:22px;font-weight:500'>You're unsubscribed.</h1><p style='color:#6b5f80'>You won't receive the Bimz Insider anymore. You're always welcome back.</p>"
      : "<h1 style='font-size:22px;font-weight:500'>Link expired.</h1><p style='color:#6b5f80'>We couldn't process that unsubscribe link.</p>"}
    <p style="margin-top:24px"><a href="/" style="color:#7a55d6">Return to bimzhair.com</a></p>
  </body>`;
  return new Response(body, { headers: { "Content-Type": "text/html" } });
}
