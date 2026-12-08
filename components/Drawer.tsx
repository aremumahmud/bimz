"use client";

import { useEffect } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  UserCircleIcon,
  ShoppingBag02Icon,
  ArrowUpRight01Icon,
  ArrowRight01Icon,
} from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

const SECTIONS = [
  {
    title: "Shop",
    links: [
      { label: "Fashion & Everyday Hair", href: "/fashion" },
      { label: "Wigs by length", href: "/fashion#fash-shop" },
      { label: "Hair Toppers", href: "/toppers" },
      { label: "Accessories", href: "/accessories" },
      { label: "Build Your Own Wig", href: "/builder" },
      { label: "Rent a Wig", href: "/rental" },
      { label: "Medical Wigs", href: "/medical" },
    ],
  },
  {
    title: "Getting started",
    links: [
      { label: "Our Story", href: "/" },
      { label: "How can we help you today?", href: "/#paths" },
      { label: "Find My Hair guide", href: "/guide" },
      { label: "Medical & Hair-Loss Support", href: "/medical" },
      { label: "Medical Wig Collection", href: "/medical#med-shop" },
      { label: "Medical Custom Piece", href: "/medical-builder" },
    ],
  },
  {
    title: "Guides & resources",
    links: [
      { label: "Documents & policies", href: "/policies" },
      { label: "Pre-Consultation Intake", href: "/intake" },
      { label: "Size & Measuring Guide", href: "/size-guide" },
      { label: "Insurance & Payment Guide", href: "/policies/insurance-guide" },
      { label: "How-to Videos", href: "/#film" },
    ],
  },
  {
    title: "Consultations",
    links: [
      { label: "Book Your Consultation", href: "/consult" },
      { label: "Help Us Prepare for You", href: "/intake" },
      { label: "Book in Frisco", href: "/booking?type=studio" },
      { label: "Book a Virtual Consultation", href: "/booking?type=virtual" },
    ],
  },
];

export default function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const { count } = useCart();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <div className={`drawer2${open ? " open" : ""}`} aria-hidden={!open}>
      <button className="drawer2-veil" aria-label="Close menu" onClick={onClose} tabIndex={open ? 0 : -1} />
      <aside className="drawer2-pane" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="drawer2-top">
          <Link href="/" className="drawer2-logo" onClick={onClose} aria-label="Bimz Hair — home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/bimz-logo.avif" alt="Bimz Hair" />
          </Link>
          <button className="drawer2-close" onClick={onClose} aria-label="Close menu" tabIndex={open ? 0 : -1}>
            <HugeiconsIcon icon={Cancel01Icon} size={20} strokeWidth={1.8} />
          </button>
        </div>

        <Link href={user ? "/profile" : "/login"} className="drawer2-account" onClick={onClose} tabIndex={open ? 0 : -1}>
          <span className="drawer2-account-ic" aria-hidden="true">
            <HugeiconsIcon icon={UserCircleIcon} size={24} strokeWidth={1.6} />
          </span>
          <span className="drawer2-account-tx">
            <b>{user ? user.name : "Sign in / Create account"}</b>
            <span>{user ? "View My Bimz" : "Save your pieces, builds & matches"}</span>
          </span>
          <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
        </Link>

        <nav className="drawer2-nav">
          {SECTIONS.map((sec) => (
            <div className="drawer2-sec" key={sec.title}>
              <h5>{sec.title}</h5>
              <ul>
                {sec.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} onClick={onClose} tabIndex={open ? 0 : -1}>
                      {l.label}
                      <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={1.8} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <Link href="/cart" className="drawer2-cart" onClick={onClose} tabIndex={open ? 0 : -1}>
          <HugeiconsIcon icon={ShoppingBag02Icon} size={18} strokeWidth={1.7} />
          Your cart{count > 0 ? ` · ${count}` : ""}
        </Link>
      </aside>
    </div>
  );
}
