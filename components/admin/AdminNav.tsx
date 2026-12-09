"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  DashboardSquare01Icon,
  Calendar03Icon,
  PackageIcon,
  ChartLineData02Icon,
  Settings02Icon,
  ShoppingBag02Icon,
  DeliveryTruck01Icon,
  TShirtIcon,
  SparklesIcon,
  Mail01Icon,
  BubbleChatIcon,
  StarIcon,
  CheckListIcon,
  ClipboardCheckIcon,
  Clock01Icon,
  Mic01Icon,
  KanbanIcon,
} from "@hugeicons/core-free-icons";

type Item = { href: string; label: string; icon: typeof DashboardSquare01Icon; exact?: boolean };

/* Grouped so the sidebar reads as a few short sections instead of one long list. */
const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: DashboardSquare01Icon, exact: true },
      { href: "/admin/pipeline", label: "Pipeline", icon: KanbanIcon },
      { href: "/admin/approvals", label: "Approvals", icon: CheckListIcon },
      { href: "/admin/analytics", label: "Analytics", icon: ChartLineData02Icon },
    ],
  },
  {
    title: "Clients",
    items: [
      { href: "/admin/consultations", label: "Consultations", icon: Calendar03Icon },
      { href: "/admin/availability", label: "Availability", icon: Clock01Icon },
      { href: "/admin/forms", label: "Client forms", icon: ClipboardCheckIcon },
    ],
  },
  {
    title: "Orders",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag02Icon },
      { href: "/admin/shipping", label: "Shipping", icon: DeliveryTruck01Icon },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: TShirtIcon },
      { href: "/admin/inventory", label: "Inventory", icon: PackageIcon },
      { href: "/admin/catalog-audit", label: "Catalog audit", icon: CheckListIcon },
      { href: "/admin/reviews", label: "Reviews", icon: StarIcon },
    ],
  },
  {
    title: "Marketing & assistants",
    items: [
      { href: "/admin/newsletter", label: "Newsletter", icon: Mail01Icon },
      { href: "/admin/chatbot", label: "Chatbot", icon: BubbleChatIcon },
      { href: "/admin/ai", label: "BIMZ AI", icon: SparklesIcon },
      { href: "/admin/voice", label: "Voice", icon: Mic01Icon },
    ],
  },
  {
    title: "Settings",
    items: [{ href: "/admin/settings", label: "Settings", icon: Settings02Icon }],
  },
];

export default function AdminNav() {
  const path = usePathname();
  return (
    <nav className="adm-nav" aria-label="Admin">
      {GROUPS.map((g) => (
        <div key={g.title} className="adm-nav-group">
          <span className="adm-nav-title">{g.title}</span>
          {g.items.map((it) => {
            const on = it.exact ? path === it.href : path === it.href || path.startsWith(it.href + "/");
            return (
              <Link key={it.href} href={it.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>
                <HugeiconsIcon icon={it.icon} size={18} strokeWidth={1.7} />
                {it.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
