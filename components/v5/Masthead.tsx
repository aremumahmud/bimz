"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Menu01Icon,
  Search01Icon,
  UserCircleIcon,
  ShoppingBag02Icon,
  ArrowRight02Icon,
} from "@hugeicons/core-free-icons";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";

/* Shared v5 masthead (announcement bar + header) — used by the home hero and
   the shop pages. Rendered inside a `.v5hero` section, which supplies the plum
   ground (and, on the home page, the photo behind it). "#menu" and "#search"
   are picked up by AppChrome's document click handler. */

const NAV = [
  { href: "/medical", label: "Medical", match: "/medical" },
  { href: "/fashion", label: "Fashion", match: "/fashion" },
  { href: "/fashion?type=Toppers", label: "Toppers", match: null },
  { href: "/builder", label: "Custom", match: "/builder" },
  { href: "/consult", label: "Consultations", match: "/consult" },
  { href: "/#bimz-experience", label: "Our story", match: null },
];

export default function Masthead() {
  const pathname = usePathname();
  const { count } = useCart();
  const { user } = useAuth();

  return (
    <>
      <div className="v5hero-topbar">
        <div className="v5wrap">
          <span className="v5hero-live">
            <span className="v5pulse" />
            Now booking private consultations
          </span>
          <span>Free virtual fittings · 100% human hair · Frisco, Texas</span>
        </div>
      </div>

      <header className="v5wrap v5hero-header">
        <a className="v5icon v5menu" href="#menu" aria-label="Open menu">
          <HugeiconsIcon icon={Menu01Icon} size={22} strokeWidth={1.5} />
        </a>
        <nav aria-label="Main" className="v5hero-nav">
          {NAV.map((n) => {
            const on = n.match != null && (pathname === n.match || pathname.startsWith(n.match + "/"));
            return (
              <Link key={n.label} className={`v5ul${on ? " v5nav-on" : ""}`} href={n.href} aria-current={on ? "page" : undefined}>
                {n.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/" className="v5hero-logo" aria-label="Bimz Hair — home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/bimz-logo.avif" alt="Bimz Hair" />
        </Link>
        <div className="v5hero-actions">
          <a className="v5icon" href="#search" aria-label="Search">
            <HugeiconsIcon icon={Search01Icon} size={22} strokeWidth={1.5} />
          </a>
          <Link className="v5icon" href={user ? "/profile" : "/login"} aria-label={user ? "My Bimz account" : "Sign in"}>
            <HugeiconsIcon icon={UserCircleIcon} size={22} strokeWidth={1.5} />
          </Link>
          <Link className="v5bag" href="/cart" aria-label={`Bag, ${count} item${count === 1 ? "" : "s"}`}>
            <HugeiconsIcon icon={ShoppingBag02Icon} size={20} strokeWidth={1.5} />
            <span className="v5tnum">{count}</span>
          </Link>
          <Link className="v5book" href="/booking">
            Book
            <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.8} />
          </Link>
        </div>
      </header>
    </>
  );
}
