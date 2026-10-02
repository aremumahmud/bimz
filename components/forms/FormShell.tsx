"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";

export function FormDone({ title, body }: { title: string; body: string }) {
  return (
    <section className="view">
      <div className="wrap frm">
        <div className="bkx-done">
          <span className="bkx-done-ic" aria-hidden="true"><HugeiconsIcon icon={CheckmarkCircle02Icon} size={40} strokeWidth={1.5} /></span>
          <h1>{title}</h1>
          <p>{body}</p>
          <div className="bkx-done-cta">
            <Link className="pdx-atc atc full" href="/policies">Back to documents</Link>
            <Link className="pdx-secondary" href="/booking">My consultation</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
