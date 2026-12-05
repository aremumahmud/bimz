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
} from "@hugeicons/core-free-icons";

const ITEMS = [
  { href: "/admin", label: "Dashboard", icon: DashboardSquare01Icon, exact: true },
  { href: "/admin/ai", label: "BIMZ AI", icon: SparklesIcon },
  { href: "/admin/voice", label: "Voice", icon: Mic01Icon },
  { href: "/admin/chatbot", label: "Chatbot", icon: BubbleChatIcon },
  { href: "/admin/consultations", label: "Consultations", icon: Calendar03Icon },
  { href: "/admin/availability", label: "Availability", icon: Clock01Icon },
  { href: "/admin/forms", label: "Client Forms", icon: ClipboardCheckIcon },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag02Icon },
  { href: "/admin/shipping", label: "Shipping", icon: DeliveryTruck01Icon },
  { href: "/admin/products", label: "Products", icon: TShirtIcon },
  { href: "/admin/catalog-audit", label: "Catalog Audit", icon: CheckListIcon },
  { href: "/admin/inventory", label: "Inventory", icon: PackageIcon },
  { href: "/admin/reviews", label: "Reviews", icon: StarIcon },
  { href: "/admin/newsletter", label: "Newsletter", icon: Mail01Icon },
  { href: "/admin/analytics", label: "Analytics", icon: ChartLineData02Icon },
  { href: "/admin/settings", label: "Settings", icon: Settings02Icon },
];

export default function AdminNav() {
  const path = usePathname();
  return (
    <nav className="adm-nav">
      {ITEMS.map((it) => {
        const on = it.exact ? path === it.href : path.startsWith(it.href);
        return (
          <Link key={it.href} href={it.href} className={on ? "on" : ""}>
            <HugeiconsIcon icon={it.icon} size={18} strokeWidth={1.7} />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
