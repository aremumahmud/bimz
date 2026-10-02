import { fragments } from "@/lib/fragments";

/**
 * Renders a static view fragment (ported verbatim from the original artifact,
 * with hash links rewritten to real routes). Interactive views (guide, product)
 * have their own components instead.
 */
export default function ViewHtml({ name }: { name: keyof typeof fragments }) {
  return <section className="view" dangerouslySetInnerHTML={{ __html: fragments[name] }} />;
}
