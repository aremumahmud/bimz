/** @type {import('next').NextConfig} */
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
];
const NO_FRAMES = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
];
const PRIVATE_LINKS = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cache-Control", value: "no-store" },
];

const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Sign-in, consent and admin screens must never be framed (clickjacking).
      { source: "/admin/:path*", headers: NO_FRAMES },
      { source: "/login", headers: NO_FRAMES },
      { source: "/mcp/:path*", headers: [...NO_FRAMES, { key: "Referrer-Policy", value: "same-origin" }, { key: "Cache-Control", value: "private, no-store" }] },
      // Secret-bearing links: no referrer leak, no caching.
      { source: "/quote/:path*", headers: PRIVATE_LINKS },
      { source: "/review/:path*", headers: PRIVATE_LINKS },
      { source: "/prepare/:path*", headers: PRIVATE_LINKS },
      { source: "/aftercare/:path*", headers: PRIVATE_LINKS },
      { source: "/track/:path*", headers: PRIVATE_LINKS },
      { source: "/booking", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },
};

module.exports = nextConfig;
