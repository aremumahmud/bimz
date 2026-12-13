"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import IdleTimeout from "@/components/IdleTimeout";
import {
  Menu01Icon,
  Search01Icon,
  UserCircleIcon,
  ShoppingBag02Icon,
  ArrowRight01Icon,
} from "@hugeicons/core-free-icons";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import SearchOverlay from "@/components/SearchOverlay";
import Drawer from "@/components/Drawer";
import FilmReel from "@/components/home/FilmReel";
import ChatWidget from "@/components/ChatWidget";
import Insider from "@/components/chrome/Insider";
import Prefoot from "@/components/chrome/Prefoot";
import Contact from "@/components/chrome/Contact";
import Footer from "@/components/chrome/Footer";

const NAV = [
  { href: "/fashion", key: "fashion", label: "Shop Hair" },
  { href: "/medical", key: "medical", label: "Medical Support" },
  { href: "/guide", key: "guide", label: "Find My Hair" },
  { href: "/builder", key: "builder", label: "Build Your Wig" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { count } = useCart();
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Close overlays on route change.
  useEffect(() => {
    setSearchOpen(false);
  }, [pathname]);

  // Close the drawer whenever the route changes.
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // Intercept clicks on links injected via dangerouslySetInnerHTML (view bodies,
  // footer chrome, drawer) so internal navigation behaves like the original SPA.
  const onDocClick = useCallback(
    (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement)?.closest?.("a");
      if (!a) return;
      const href = a.getAttribute("href");
      if (!href) return;
      if (href === "#menu") {
        e.preventDefault();
        setDrawerOpen(true);
        return;
      }
      if (href === "#search") {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if (href === "#close") {
        e.preventDefault();
        setDrawerOpen(false);
        return;
      }
      // external / new-tab / anchors we don't manage
      if (a.target === "_blank" || /^https?:|^mailto:|^tel:/.test(href)) return;
      if (href.startsWith("/") || href.startsWith("#")) {
        e.preventDefault();
        setDrawerOpen(false);
        router.push(href);
      }
    },
    [router]
  );

  useEffect(() => {
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [onDocClick]);

  // Standalone screens (auth, admin) render without the shared storefront chrome.
  const bare = pathname === "/login" || pathname.startsWith("/admin") || pathname.startsWith("/mcp/");
  if (bare) {
    return <><IdleTimeout /><main className="bare">{children}</main></>;
  }

  // v5 pages (home + the two shop collections) render their own masthead and
  // footer, so the shared topline/header and footer stack are skipped there.
  const V5_ROUTES = ["/", "/shop", "/booking", "/medical", "/fashion", "/builder", "/consult", "/cart", "/checkout", "/profile", "/guide", "/toppers", "/accessories", "/medical-support", "/our-story", "/size-guide"];
  // Pages wrapped in <V5Frame> (content pages, client forms, emailed links) render their own v5 masthead/footer too.
  const V5_PREFIXES = ["/faq", "/policies", "/insurance-billing", "/intake", "/consent", "/photo-authorization", "/authorization", "/check-in", "/prepare/", "/aftercare/", "/review/", "/resources", "/rental", "/track/", "/quote/", "/profile/"];
  const home =
    V5_ROUTES.includes(pathname) ||
    pathname.startsWith("/product/") ||
    V5_PREFIXES.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : p + "/"));

  return (
    <>
      <IdleTimeout />
      {!home && (<>
      <div className="topline">
        <div className="wrap">
          <span>Frisco, Texas &amp; Oakville, Ontario</span>
          <span>Virtual consultations available</span>
          <span>Worldwide shipping</span>
        </div>
      </div>

      <header className="nav">
        <div className="wrap">
          <div className="nav-left">
            <button
              className="icon-btn menu-btn"
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <HugeiconsIcon icon={Menu01Icon} size={22} strokeWidth={1.5} />
            </button>
            <nav className="links">
              {NAV.map((n) => (
                <Link
                  key={n.key}
                  href={n.href}
                  data-nav={n.key}
                  className={isActive(pathname, n.href) ? "on" : undefined}
                >
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>

          <Link className="logo logo-img" href="/" aria-label="Bimz Hair — home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/bimz-logo.avif" alt="Bimz Hair" />
          </Link>

          <div className="navcta">
            <button className="icon-btn" type="button" aria-label="Search" onClick={() => setSearchOpen(true)}>
              <HugeiconsIcon icon={Search01Icon} size={20} strokeWidth={1.5} />
            </button>
            <Link className="icon-btn" href={user ? "/profile" : "/login"} aria-label={user ? "My Bimz account" : "Sign in"}>
              <HugeiconsIcon icon={UserCircleIcon} size={20} strokeWidth={1.5} />
            </Link>
            <Link className="icon-btn ico-bag" href="/cart" aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}>
              <HugeiconsIcon icon={ShoppingBag02Icon} size={20} strokeWidth={1.5} />
              {count > 0 ? <span className="cart-badge">{count}</span> : null}
            </Link>
            <Link className="btn btn-purple book-btn" href="/booking">
              <span>Book</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </header>
      </>)}

      {children}

      {/* Shared footer chrome (the v5 home page renders its own) */}
      {!home && (<>
      <Insider />
      <FilmReel />
      <Prefoot />
      <Contact />
      <Footer />
      </>)}

      {/* Search overlay */}
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Slide-out drawer menu */}
      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Website chat assistant */}
      <ChatWidget />
    </>
  );
}
