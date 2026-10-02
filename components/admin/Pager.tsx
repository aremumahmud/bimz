import Link from "next/link";

// Server-rendered pagination. Builds hrefs from the current path + params.
export default function Pager({
  path,
  params = {},
  page,
  totalPages,
}: {
  path: string;
  params?: Record<string, string | undefined>;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${path}?${qs}` : path;
  };

  // Windowed page numbers: 1 … p-1 p p+1 … N
  const pages: (number | "gap")[] = [];
  const add = (n: number) => pages.push(n);
  add(1);
  if (page > 3) pages.push("gap");
  for (let p = Math.max(2, page - 1); p <= Math.min(totalPages - 1, page + 1); p++) add(p);
  if (page < totalPages - 2) pages.push("gap");
  if (totalPages > 1) add(totalPages);

  return (
    <nav className="adm-pager" aria-label="Pagination">
      {page > 1 ? <Link className="nav" href={href(page - 1)}>← Prev</Link> : <span className="nav disabled">← Prev</span>}
      {pages.map((p, i) =>
        p === "gap" ? (
          <span key={`g${i}`} className="gap">…</span>
        ) : p === page ? (
          <span key={p} className="on">{p}</span>
        ) : (
          <Link key={p} href={href(p)}>{p}</Link>
        ),
      )}
      {page < totalPages ? <Link className="nav" href={href(page + 1)}>Next →</Link> : <span className="nav disabled">Next →</span>}
    </nav>
  );
}
