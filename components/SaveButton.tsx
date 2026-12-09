"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { FavouriteIcon } from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import { useSaved, rememberPendingSave } from "@/context/SavedContext";
import AuthGate from "@/components/AuthGate";

export default function SaveButton({
  slug,
  variant = "full",
  className,
}: {
  slug: string;
  variant?: "full" | "icon" | "card";
  className?: string;
}) {
  const { user } = useAuth();
  const { has, toggle, error } = useSaved();
  const [tried, setTried] = useState(false);
  const [gate, setGate] = useState(false);
  const saved = has(slug);

  const onClick = () => {
    if (!user) {
      // Remember the piece and save it as soon as they've signed in or created an account.
      rememberPendingSave(slug);
      setGate(true);
      return;
    }
    setTried(true);
    toggle(slug);
  };

  return (
    <>
      <button
        type="button"
        className={`savebtn ${variant} ${saved ? "on" : ""} ${className ?? ""}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onClick();
        }}
        aria-pressed={saved}
        aria-label={saved ? "Saved" : "Save this piece"}
        title={saved ? "Saved" : "Save"}
      >
        <HugeiconsIcon icon={FavouriteIcon} size={variant === "full" ? 17 : variant === "card" ? 18 : 20} strokeWidth={saved ? 2.2 : 1.7} />
        {variant === "full" ? (saved ? "Saved" : "Save") : null}
      </button>
      {tried && error ? <span className="savebtn-err" role="alert">{error}</span> : null}
      <AuthGate
        open={gate}
        onClose={() => setGate(false)}
        title="Save the pieces you love"
        body="Create a free account or sign in to keep this piece in My Bimz. We'll save it for you as soon as you're in."
      />
    </>
  );
}
