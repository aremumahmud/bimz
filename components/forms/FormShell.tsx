"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { useAuth } from "@/context/AuthContext";
import V5Frame from "@/components/v5/V5Frame";

/* "Done" screen shared by every client form (consent, cranial consent, photo
   authorization, billing, health-information authorization).
   Signed in → back to My Bimz (where the form now shows as completed).
   Guest → back to the documents list, or home. */
export function FormDone({ title, body }: { title: string; body: string }) {
  const { user } = useAuth();
  return (
    <V5Frame>
      <div className="wrap frm">
        <div className="bkx-done">
          <span className="bkx-done-ic" aria-hidden="true"><HugeiconsIcon icon={CheckmarkCircle02Icon} size={40} strokeWidth={1.5} /></span>
          <h1>{title}</h1>
          <p>{body}</p>
          <div className="bkx-done-cta">
            {user ? (
              <>
                <Link className="pdx-atc atc full" href="/profile?tab=consultations">
                  Back to My Bimz <HugeiconsIcon icon={ArrowRight02Icon} size={16} strokeWidth={1.8} />
                </Link>
                <Link className="pdx-secondary" href="/policies">Back to documents</Link>
              </>
            ) : (
              <>
                <Link className="pdx-atc atc full" href="/policies">Back to documents</Link>
                <Link className="pdx-secondary" href="/">Back home</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </V5Frame>
  );
}
