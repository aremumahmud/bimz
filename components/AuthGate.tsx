"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { FavouriteIcon, Cancel01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";

export default function AuthGate({
  open,
  onClose,
  title = "Create an account to save this",
  body = "Sign in or create a free account to save your progress — your pieces, builds and matches, kept for next time.",
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  body?: string;
}) {
  const pathname = usePathname();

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

  if (!open) return null;
  const next = encodeURIComponent(pathname || "/");

  return (
    <div className="gate" role="dialog" aria-modal="true" aria-label={title}>
      <button className="gate-veil" aria-label="Close" onClick={onClose} />
      <div className="gate-card">
        <button className="gate-close" onClick={onClose} aria-label="Close">
          <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={1.8} />
        </button>
        <span className="gate-ic" aria-hidden="true">
          <HugeiconsIcon icon={FavouriteIcon} size={28} strokeWidth={1.6} />
        </span>
        <h2>{title}</h2>
        <p>{body}</p>
        <div className="gate-cta">
          <Link className="gate-primary" href={`/login?mode=signup&next=${next}`} onClick={onClose}>
            Create account
            <HugeiconsIcon icon={ArrowRight01Icon} size={16} strokeWidth={2} />
          </Link>
          <Link className="gate-secondary" href={`/login?next=${next}`} onClick={onClose}>
            Sign in
          </Link>
        </div>
        <button className="gate-later" onClick={onClose}>
          Not now
        </button>
      </div>
    </div>
  );
}
