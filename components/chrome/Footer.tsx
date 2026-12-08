import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  InstagramIcon,
  NewTwitterIcon,
  YoutubeIcon,
  TiktokIcon,
  ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";

const COLUMNS = [
  {
    title: "Shop",
    links: [
      { label: "All Wigs", href: "/fashion" },
      { label: "Custom Wigs", href: "/builder" },
      { label: "Toppers", href: "/toppers" },
      { label: "Accessories", href: "/accessories" },
      { label: "Medical Wigs", href: "/medical" },
      { label: "Rent a Wig", href: "/rental" },
    ],
  },
  {
    title: "Help",
    links: [
      { label: "FAQs", href: "/faq" },
      { label: "Documents & policies", href: "/policies" },
      { label: "Privacy", href: "/policies/privacy" },
      { label: "Returns & Exchanges", href: "/policies/returns" },
      { label: "Care Guide", href: "/resources" },
      { label: "Size Guide", href: "/size-guide" },
      { label: "Contact", href: "/consult" },
    ],
  },
  {
    title: "About",
    links: [
      { label: "Our Story", href: "/#bimz-experience" },
      { label: "Bimz on Film", href: "/#film" },
      { label: "Consultations", href: "/consult" },
      { label: "Hair Quiz", href: "/guide" },
      { label: "My Bimz", href: "/profile" },
    ],
  },
];

const SOCIAL = [
  { icon: InstagramIcon, label: "Instagram", href: "https://instagram.com" },
  { icon: NewTwitterIcon, label: "X", href: "https://x.com" },
  { icon: YoutubeIcon, label: "YouTube", href: "https://youtube.com" },
  { icon: TiktokIcon, label: "TikTok", href: "https://tiktok.com" },
];

export default function Footer() {
  return (
    <footer className="footer3">
      <div className="wrap footer3-inner">
        <div className="footer3-top">
          <div className="footer3-left">
            <Link href="/" className="footer3-logo" aria-label="Bimz Hair — home">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/bimz-logo.avif" alt="Bimz Hair" />
            </Link>
            <div className="footer3-social">
              {SOCIAL.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="footer3-soc"
                >
                  <HugeiconsIcon icon={s.icon} size={18} strokeWidth={1.7} />
                </a>
              ))}
            </div>
            <address className="footer3-contact">
              <p>
                16458 Ryder Rock
                <br />
                Frisco, Texas 75033
              </p>
              <a href="mailto:hello@bimzhair.com">hello@bimzhair.com</a>
              <a href="tel:+18323599658">+1 (832) 359-9658</a>
            </address>
          </div>

          <div className="footer3-cols">
            {COLUMNS.map((col) => (
              <div className="footer3-col" key={col.title}>
                <h4>{col.title}</h4>
                <ul>
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link href={l.href}>{l.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="footer3-divider">
          <span className="footer3-line" />
          <Link href="/booking" className="footer3-pill">
            Book a Consultation
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={2} />
          </Link>
        </div>

        <div className="footer3-sub">
          <p className="footer3-blurb">
            Luxury hair and personal guidance — from your first question to the perfect fit. Frisco,
            Texas · virtual worldwide.
          </p>
          <div className="footer3-legal">
            <Link href="/policies/returns">Appointment, Order &amp; Returns Policy</Link>
            <Link href="/policies/privacy">Privacy Policy</Link>
          </div>
        </div>
      </div>

      <div className="footer3-watermark" aria-hidden="true">
        Bimz Hair
      </div>
    </footer>
  );
}
