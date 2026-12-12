"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Cancel01Icon,
  UserCircleIcon,
  ShoppingBag02Icon,
  ArrowRight02Icon,
  ArrowUpRight01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  CallIcon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

/* Side menu (v5), one section at a time: a calm first screen with five
   choices; "Shop Hair" and "More from Bimz" slide in their own screens with
   a Back button. Account + Bag stay pinned at the bottom. */

const COLLECTIONS = [
  { label: "Medical Wigs", href: "/medical", img: "/images/banners/medical.webp" },
  { label: "Toppers", href: "/toppers", img: "/images/banners/toppers.webp" },
  { label: "Fashion Wigs", href: "/fashion", img: "/images/banners/fashion.webp" },
  { label: "Accessories", href: "/accessories", img: "/images/banners/accessories.webp" },
];

const PRIMARY = [
  { label: "Find My Hair", sub: "The one-minute guide", href: "/guide" },
  { label: "Custom Wig", sub: "Design yours, request an estimate", href: "/builder" },
  { label: "Book a Consultation", sub: "Frisco, Oakville or virtual", href: "/consult" },
];

const SECONDARY = [
  { label: "Medical & Hair Loss Support", href: "/medical-support" },
  { label: "Size & Fit", href: "/size-guide" },
  { label: "Insurance & Medicaid", href: "/policies/insurance-guide" },
  { label: "The Bimz Story", href: "/our-story" },
  { label: "FAQs", href: "/faq" },
  { label: "Documents & policies", href: "/policies" },
];

export default function Drawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const { count } = useCart();
  const pathname = usePathname();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<"root" | "shop" | "more">("root");
  const tab = open ? 0 : -1;
  const rootTab = open && view === "root" ? 0 : -1;
  const shopTab = open && view === "shop" ? 0 : -1;
  const moreTab = open && view === "more" ? 0 : -1;
  const panelRef = useRef<HTMLDivElement>(null);
  const go = (v: "root" | "shop" | "more") => {
    setView(v);
    // move focus to the new screen's heading/back button for keyboard + screen-reader users
    // preventScroll: the new screen is still sliding in, and a normal focus() would
    // scroll the clipped container sideways and leave every screen displaced.
    requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>(`[data-view="${v}"] [data-focus]`)?.focus({ preventScroll: true });
      if (panelRef.current) panelRef.current.scrollLeft = 0;
    });
  };
  const on = (href: string) => pathname === href || pathname.startsWith(href + "/");

  // Always reopen on the first screen.
  useEffect(() => {
    if (!open) setView("root");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => closeRef.current?.focus(), 60);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <div className={`v5d${open ? " open" : ""}`} aria-hidden={!open}>
      <button className="v5d-veil" aria-label="Close menu" onClick={onClose} tabIndex={-1} />
      <aside className="v5d-pane" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="v5d-top">
          <Link href="/" className="v5d-logo" onClick={onClose} aria-label="Bimz Hair — home" tabIndex={tab}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/bimz-logo.avif" alt="Bimz Hair" />
          </Link>
          <button ref={closeRef} className="v5d-close" onClick={onClose} aria-label="Close menu" tabIndex={tab}>
            <HugeiconsIcon icon={Cancel01Icon} size={20} strokeWidth={1.8} />
          </button>
        </div>

        <div className={`v5d-views is-${view}`} ref={panelRef}>
          {/* ---------- 1 · first screen ---------- */}
          <div className="v5d-view" data-view="root" aria-hidden={view !== "root"}>
            <nav aria-label="Main">
              <ul className="v5d-primary">
                <li>
                  <button type="button" className="v5d-row" onClick={() => go("shop")} tabIndex={rootTab} aria-haspopup="true" data-focus>
                    <span>
                      <b>Shop Hair</b>
                      <small>Medical, toppers, fashion & accessories</small>
                    </span>
                    <span className="v5d-arrow" aria-hidden="true">
                      <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.8} />
                    </span>
                  </button>
                </li>
                {PRIMARY.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={onClose} tabIndex={rootTab} className="v5d-row" aria-current={on(l.href) ? "page" : undefined}>
                      <span>
                        <b>{l.label}</b>
                        <small>{l.sub}</small>
                      </span>
                      <span className="v5d-arrow v5d-arrow-soft" aria-hidden="true">
                        <HugeiconsIcon icon={ArrowRight02Icon} size={18} strokeWidth={1.7} />
                      </span>
                    </Link>
                  </li>
                ))}
                <li>
                  <button type="button" className="v5d-row v5d-row-quiet" onClick={() => go("more")} tabIndex={rootTab} aria-haspopup="true">
                    <span>
                      <b>More from Bimz</b>
                      <small>Support, sizing, Medicaid, our story</small>
                    </span>
                    <span className="v5d-arrow" aria-hidden="true">
                      <HugeiconsIcon icon={ArrowRight01Icon} size={18} strokeWidth={1.8} />
                    </span>
                  </button>
                </li>
              </ul>
            </nav>
          </div>

          {/* ---------- 2 · Shop Hair ---------- */}
          <div className="v5d-view" data-view="shop" aria-hidden={view !== "shop"}>
            <button type="button" className="v5d-back" onClick={() => go("root")} tabIndex={shopTab} data-focus>
              <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={1.8} /> Back
            </button>
            <h2 className="v5d-title">Shop Hair</h2>
            <ul className="v5d-tiles">
              {COLLECTIONS.map((c) => (
                <li key={c.href}>
                  <Link href={c.href} onClick={onClose} tabIndex={shopTab} className={`v5d-tile${on(c.href) ? " is-on" : ""}`} aria-current={on(c.href) ? "page" : undefined}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.img} alt="" loading="lazy" />
                    <span>{c.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/shop" onClick={onClose} tabIndex={shopTab} className="v5d-wide">
              All collections <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.8} />
            </Link>
          </div>

          {/* ---------- 3 · More from Bimz ---------- */}
          <div className="v5d-view" data-view="more" aria-hidden={view !== "more"}>
            <button type="button" className="v5d-back" onClick={() => go("root")} tabIndex={moreTab} data-focus>
              <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={1.8} /> Back
            </button>
            <h2 className="v5d-title">More from Bimz</h2>
            <ul className="v5d-secondary">
              {SECONDARY.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} onClick={onClose} tabIndex={moreTab} aria-current={on(l.href) ? "page" : undefined}>
                    {l.label}
                    <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.7} />
                  </Link>
                </li>
              ))}
            </ul>
            <div className="v5d-contact">
              <span className="v5d-contact-label">Talk to us</span>
              <a href="tel:+18323599658" tabIndex={moreTab}>
                <HugeiconsIcon icon={CallIcon} size={16} strokeWidth={1.7} /> <span className="v5tnum">+1 (832) 359-9658</span>
              </a>
              <a href="mailto:hello@bimzhair.com" tabIndex={moreTab}>
                <HugeiconsIcon icon={Mail01Icon} size={16} strokeWidth={1.7} /> hello@bimzhair.com
              </a>
            </div>
          </div>
        </div>

        <div className="v5d-foot">
          <Link href={user ? "/profile" : "/login"} onClick={onClose} tabIndex={tab} className="v5d-foot-btn">
            <HugeiconsIcon icon={UserCircleIcon} size={20} strokeWidth={1.6} />
            <span>
              <b>{user ? "My Bimz" : "Sign in"}</b>
              <small>{user ? user.name || "Your account" : "or join"}</small>
            </span>
          </Link>
          <Link href="/cart" onClick={onClose} tabIndex={tab} className="v5d-foot-btn v5d-foot-bag">
            <HugeiconsIcon icon={ShoppingBag02Icon} size={20} strokeWidth={1.6} />
            <span>
              <b>Bag</b>
              <small className="v5tnum">{count === 0 ? "Empty" : `${count} piece${count === 1 ? "" : "s"}`}</small>
            </span>
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={15} strokeWidth={1.8} />
          </Link>
        </div>
      </aside>
    </div>
  );
}
