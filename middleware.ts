import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { checkRequest } from "@/lib/rateLimit";

// Refreshes the Supabase auth session on each request so Server Components and
// route handlers see a current session (and expired tokens get rotated).
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  let rl = "";
  if (path.startsWith("/api/")) {
    const check = await checkRequest(request.method, path, request.headers);
    rl = check.via;
    if (!check.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a minute and try again." },
        { status: 429, headers: { "retry-after": "60", "x-bimz-rl": rl } },
      );
    }
    // API routes check their own auth; skip the session refresh for webhooks, cron and the MCP endpoint (bearer auth).
    if (/^\/api\/(webhooks|cron)(\/|$)/.test(path) || path === "/api/mcp") return NextResponse.next({ headers: { "x-bimz-rl": rl } });
  }

  // Most visitors aren't signed in: with no Supabase auth cookie there is no
  // session to refresh, so skip building a client (saves CPU on every page).
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("-auth-token"));
  if (!hasSession) {
    if (path.startsWith("/admin")) {
      const login = request.nextUrl.clone();
      login.pathname = "/login";
      login.search = `?next=${encodeURIComponent(path)}`;
      return NextResponse.redirect(login);
    }
    return rl ? NextResponse.next({ headers: { "x-bimz-rl": rl } }) : NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Touch the user to trigger a refresh if needed.
  const { data } = await supabase.auth.getUser();
  if (!data.user && request.nextUrl.pathname.startsWith("/admin")) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(login);
  }
  if (rl) response.headers.set("x-bimz-rl", rl);
  return response;
}

export const config = {
  // Run on everything except static assets and images.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:png|jpg|jpeg|avif|webp|svg|ico)$).*)"],
};
