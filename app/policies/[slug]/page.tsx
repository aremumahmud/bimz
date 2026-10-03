import Link from "next/link";
import { notFound } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { policyBySlug, policyDocs } from "@/lib/policyDocs";

export function generateStaticParams() {
  return policyDocs.map((d) => ({ slug: d.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = policyBySlug[slug];
  if (!doc) notFound();

  return (
    <section className="view">
      <div className="wrap docx">
        <div className="crumb">
          <Link href="/policies">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} /> All documents
          </Link>
        </div>
        <div className="docx-head">
          <div className="eyebrow">{doc.eyebrow}</div>
          <h1>{doc.title}</h1>
          <p>{doc.intro}</p>
          {doc.draft ? <span className="docx-draft">Draft — for review before use</span> : null}
        </div>

        <article className="docx-body">
          {doc.sections.map((s, i) => (
            <section key={i} className="docx-sec">
              {s.h ? <h2>{s.h}</h2> : null}
              {s.body?.map((p, j) => (
                <p key={j}>{p}</p>
              ))}
              {s.list ? (
                <ul>
                  {s.list.map((li, k) => (
                    <li key={k}>{li}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </article>

        <div className="docx-foot">
          Bimz Hair · Frisco, Texas · <a href="mailto:hello@bimzhair.com">hello@bimzhair.com</a>
        </div>
      </div>
    </section>
  );
}
