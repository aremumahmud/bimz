"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { FavouriteIcon } from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useSaved } from "@/context/SavedContext";
import AuthGate from "@/components/AuthGate";

export default function SaveButton({
  slug,
  variant = "full",
  className,
}: {
  slug: string;
  variant?: "full" | "icon";
  className?: string;
}) {
  const { user } = useAuth();
  const { has, toggle } = useSaved();
  const [gate, setGate] = useState(false);
  const saved = has(slug);

  const onClick = () => {
    if (!user) {
      setGate(true);
      return;
    }
    toggle(slug);
  };

  return (
    <>
      <button
        type="button"
        className={`savebtn ${variant} ${saved ? "on" : ""} ${className ?? ""}`}
        onClick={onClick}
        aria-pressed={saved}
        aria-label={saved ? "Saved" : "Save this piece"}
        title={saved ? "Saved" : "Save"}
      >
        <HugeiconsIcon icon={FavouriteIcon} size={variant === "icon" ? 20 : 17} strokeWidth={saved ? 2.2 : 1.7} />
        {variant === "full" ? (saved ? "Saved" : "Save") : null}
      </button>
      <AuthGate open={gate} onClose={() => setGate(false)} />
    </>
  );
}
