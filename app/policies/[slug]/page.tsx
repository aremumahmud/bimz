import Link from "next/link";
import { notFound } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { policyBySlug, policyDocs } from "@/lib/policyDocs";
import V5Frame from "@/components/v5/V5Frame";

export function generateStaticParams() {
  return policyDocs.map((d) => ({ slug: d.slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const doc = policyBySlug[slug];
  if (!doc) notFound();

  return (
    <V5Frame image={slug === "insurance-guide" ? "/images/banners/insurance.webp" : "/images/banners/policies.webp"} imageRight={slug !== "insurance-guide"} title={doc.title} lede={doc.intro}>
      <div className="wrap docx">
        <div className="crumb">
          <Link href="/policies">
            <HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} /> All documents
          </Link>
        </div>
        {doc.draft ? <p className="docx-draft-note">Draft — for review before use</p> : null}
        {slug === "insurance-guide" ? (
          <p className="docx-medicaid" role="note">
            <b>Medicaid</b>
            Bimz accepts Medicaid. Contact us to confirm your plan, what&apos;s covered, and what you&apos;ll need before you order.
          </p>
        ) : null}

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
    </V5Frame>
  );
}
