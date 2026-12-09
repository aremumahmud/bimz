import Link from "next/link";
import { notFound } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight02Icon, Idea01Icon } from "@hugeicons/core-free-icons";
import V5Frame from "@/components/v5/V5Frame";
import { GUIDES, guideBySlug } from "@/lib/resourceGuides";

/* A single guide from lib/resourceGuides.ts (colour, length, hair & density,
   care, wearing, consultation). Linked from /resources. */

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const g = guideBySlug[(await params).slug];
  return { title: g ? `${g.title} — Bimz Hair` : "Guides & resources — Bimz Hair", description: g?.desc };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guideBySlug[slug];
  if (!g) notFound();

  return (
    <V5Frame image="/images/banners/resources.webp" title={g.title} lede={g.lede}>
      <div className="v5wrap v5-section v5-gd">
        <Link className="v5ul v5-gd-back" href="/resources">
          <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} /> All guides & resources
        </Link>

        <article className="v5-gd-body">
          {g.sections.map((s, i) => (
            <section key={i} className="v5-gd-sec">
              {s.h ? <h2>{s.h}</h2> : null}
              {s.body?.map((p, j) => <p key={j}>{p}</p>)}

              {s.swatches ? (
                <ul className="v5-gd-swatches">
                  {s.swatches.map((c) => (
                    <li key={c.name}>
                      <span className="v5-gd-chip" style={{ background: c.swatch }} aria-hidden="true" />
                      <b>{c.name}</b>
                      {c.note ? <span>{c.note}</span> : null}
                    </li>
                  ))}
                </ul>
              ) : null}

              {s.steps ? (
                <ol className="v5-gd-steps">
                  {s.steps.map((st, k) => (
                    <li key={k}>
                      <span className="v5tnum">{String(k + 1).padStart(2, "0")}</span>
                      <span><b>{st.t}</b>{st.b}</span>
                    </li>
                  ))}
                </ol>
              ) : null}

              {s.list ? (
                <ul className="v5-gd-list">
                  {s.list.map((li, k) => <li key={k}>{li}</li>)}
                </ul>
              ) : null}

              {s.table ? (
                <div className="v5-table-wrap">
                  <table className="v5-table">
                    <thead>
                      <tr>{s.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {s.table.rows.map((r, k) => (
                        <tr key={k}>
                          {r.map((c, m) => (m === 0 ? <th key={m} scope="row">{c}</th> : <td key={m}>{c}</td>))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {s.tip ? (
                <p className="v5-gd-tip">
                  <HugeiconsIcon icon={Idea01Icon} size={18} strokeWidth={1.7} />
                  <span>{s.tip}</span>
                </p>
              ) : null}
            </section>
          ))}
        </article>

        <aside className="v5-gd-related" aria-label="Related">
          <span className="v5eyebrow">Next steps</span>
          <ul>
            {g.related.map((r) => (
              <li key={r.href}>
                <Link href={r.href}>
                  {r.label} <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.7} />
                </Link>
              </li>
            ))}
          </ul>
        </aside>

        <div className="v5-res-help">
          <div>
            <b>Still have a question?</b>
            <span>Call or text +1 (832) 359-9658, or email hello@bimzhair.com. We reply within a day.</span>
          </div>
          <div className="v5-actions">
            <Link className="v5btn v5btn-ink" href="/consult">Book a free consultation <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.5} /></Link>
          </div>
        </div>
      </div>
    </V5Frame>
  );
}
