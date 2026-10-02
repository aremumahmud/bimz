import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ShieldIcon,
  InvoiceIcon,
  PackageIcon,
  PencilEdit02Icon,
  Camera01Icon,
  DocumentValidationIcon,
  HealthIcon,
  ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";

export const metadata = { title: "Documents & policies — Bimz Hair" };

const READ = [
  { icon: ShieldIcon, title: "Notice of Privacy Practices", desc: "How your information is used and your rights.", href: "/policies/privacy" },
  { icon: InvoiceIcon, title: "Insurance, Medicaid & Payment Guide", desc: "Paying yourself, insurance, Medicaid, HSA/FSA.", href: "/policies/insurance-guide" },
  { icon: PackageIcon, title: "Appointment, Order & Returns Policy", desc: "Consultations, deposits, returns and exchanges.", href: "/policies/returns" },
];

const FORMS = [
  { icon: PencilEdit02Icon, title: "Pre-Consultation Intake", desc: "Help us prepare — most questions optional.", href: "/intake", tag: "Form" },
  { icon: DocumentValidationIcon, title: "Consultation & Fitting Consent", desc: "What your consultation includes and your choices.", href: "/consent", tag: "Sign" },
  { icon: Camera01Icon, title: "Photo Authorization", desc: "Private fitting photos and public sharing — both optional.", href: "/photo-authorization", tag: "Optional" },
  { icon: InvoiceIcon, title: "Insurance Billing & Financial Responsibility", desc: "Only if you'd like us to bill your plan.", href: "/insurance-billing", tag: "If billing" },
  { icon: HealthIcon, title: "Health Information Disclosure Authorization", desc: "Only if you ask us to share with someone.", href: "/authorization", tag: "Optional" },
];

function Row({ icon, title, desc, href, tag }: { icon: typeof ShieldIcon; title: string; desc: string; href: string; tag?: string }) {
  return (
    <Link className="docx-card" href={href}>
      <span className="docx-card-ic" aria-hidden="true">
        <HugeiconsIcon icon={icon} size={22} strokeWidth={1.6} />
      </span>
      <span className="docx-card-tx">
        <b>{title}{tag ? <em className="docx-card-tag">{tag}</em> : null}</b>
        <span>{desc}</span>
      </span>
      <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
    </Link>
  );
}

export default function Page() {
  return (
    <section className="view">
      <div className="wrap docx">
        <div className="crumb">
          <Link href="/">Home</Link> &nbsp;/&nbsp; Documents &amp; policies
        </div>
        <div className="docx-head">
          <div className="eyebrow">Medical &amp; hair-loss support</div>
          <h1>Your documents, in plain language.</h1>
          <p>
            Everything you may see when arranging a medical wig — forms to complete and statements to
            read. You only enter your details once; we carry them across every form for you.
          </p>
        </div>

        <h2 className="docx-group">Forms</h2>
        <div className="docx-list">
          {FORMS.map((f) => (
            <Row key={f.href} {...f} />
          ))}
        </div>

        <h2 className="docx-group">Statements to read</h2>
        <div className="docx-list">
          {READ.map((f) => (
            <Row key={f.href} {...f} />
          ))}
        </div>

        <p className="docx-note">
          These documents are drafts for review and are not medical advice. Bimz Hair helps you
          choose, fit and care for hair pieces; we do not diagnose or treat, and we never ask for your
          medical records.
        </p>
      </div>
    </section>
  );
}
