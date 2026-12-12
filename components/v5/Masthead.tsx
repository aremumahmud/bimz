"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Menu01Icon,
  Search01Icon,
  UserCircleIcon,
  ShoppingBag02Icon,
  ArrowDown01Icon,
  ArrowRight02Icon,
} from "@hugeicons/core-free-icons";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";

/* Shared v5 masthead: announcement bar + solid burgundy header.
   Left: Shop Hair menu · Find My Hair · Custom Wig · Book a Consultation.
   Centre: logo. Right: Search · Account · Bag.
   The header always sits on its own solid band (never over a photo), so it
   stays clear of the models in the home hero. "#menu" and "#search" are
   picked up by AppChrome's document click handler. */

export const SHOP_HAIR = [
  { href: "/medical", label: "Medical Wigs", note: "Comfort-first wigs for hair loss" },
  { href: "/toppers", label: "Toppers", note: "Lift and coverage at the crown" },
  { href: "/fashion", label: "Fashion Wigs", note: "Ready-to-wear, every length" },
  { href: "/accessories", label: "Accessories", note: "Caps, grips and care" },
];
const SHOP_PATHS = ["/shop", ...SHOP_HAIR.map((s) => s.href)];

const NAV = [
  { href: "/guide", label: "Find My Hair" },
  { href: "/builder", label: "Custom Wig" },
  { href: "/consult", label: "Book a Consultation" },
];

const isOn = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + "/");

function ShopHairMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const active = SHOP_PATHS.some((p) => isOn(pathname, p));

  // Close on route change, outside click/tap.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const focusItem = (i: number) => {
    const items = wrap.current?.querySelectorAll<HTMLAnchorElement>(".v5shop-menu a");
    if (!items?.length) return;
    items[(i + items.length) % items.length].focus();
  };

  return (
    <div
      ref={wrap}
      className={`v5shop${open ? " open" : ""}`}
      // Hover opens for mouse only; touch relies on the tap (click) toggle.
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        window.clearTimeout(closeTimer.current);
        setOpen(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        closeTimer.current = window.setTimeout(() => setOpen(false), 160);
      }}
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          setOpen(false);
          btn.current?.focus();
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const items = Array.from(wrap.current?.querySelectorAll<HTMLAnchorElement>(".v5shop-menu a") ?? []);
          const at = items.indexOf(document.activeElement as HTMLAnchorElement);
          if (!open) setOpen(true);
          requestAnimationFrame(() => focusItem(at === -1 ? (e.key === "ArrowDown" ? 0 : -1) : at + (e.key === "ArrowDown" ? 1 : -1)));
        }
      }}
    >
      <button
        ref={btn}
        type="button"
        className={`v5ul v5shop-btn${active ? " v5nav-on" : ""}`}
        aria-expanded={open}
        aria-controls="v5shop-menu"
        onClick={() => setOpen((o) => !o)}
      >
        Shop Hair
        <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={1.8} />
      </button>
      <div id="v5shop-menu" className="v5shop-menu" hidden={!open}>
        <ul>
          {SHOP_HAIR.map((s) => (
            <li key={s.href}>
              <Link href={s.href} aria-current={isOn(pathname, s.href) ? "page" : undefined} onClick={() => setOpen(false)}>
                <b>{s.label}</b>
                <span>{s.note}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/shop" className="v5shop-all" onClick={() => setOpen(false)}>
          All collections
          <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.8} />
        </Link>
      </div>
    </div>
  );
}

export default function Masthead({ wide = false }: { wide?: boolean }) {
  const pathname = usePathname();
  const { count } = useCart();
  const { user } = useAuth();
  const wrap = `v5wrap${wide ? " v5wide" : ""}`;

  return (
    <div className="v5mast">
      <div className="v5hero-topbar">
        <div className={wrap}>
          <span className="v5hero-live">
            <span className="v5pulse" />
            Now booking private consultations
          </span>
          <span>Free virtual fittings · 100% human hair · Frisco, TX & Oakville, ON</span>
        </div>
      </div>

      <header className={`${wrap} v5hero-header`}>
        <a className="v5icon v5menu" href="#menu" aria-label="Open menu">
          <HugeiconsIcon icon={Menu01Icon} size={22} strokeWidth={1.5} />
        </a>
        <nav aria-label="Main" className="v5hero-nav">
          <ShopHairMenu pathname={pathname} />
          {NAV.map((n) => {
            const on = isOn(pathname, n.href);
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
          <Link className="v5bag" href="/cart" data-count={count} aria-label={`Bag, ${count} item${count === 1 ? "" : "s"}`}>
            <HugeiconsIcon icon={ShoppingBag02Icon} size={20} strokeWidth={1.5} />
            <span className="v5tnum">{count}</span>
          </Link>
        </div>
      </header>
    </div>
  );
}
