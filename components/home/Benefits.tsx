import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  FavouriteIcon,
  ArrowReloadHorizontalIcon,
  PaletteIcon,
  CreditCardIcon,
} from "@hugeicons/core-free-icons";

const ITEMS = [
  {
    icon: FavouriteIcon,
    title: "Loved by our clients",
    body: (
      <>
        Real reviews from real women · <Link href="/#reviews">read them</Link>
      </>
    ),
  },
  {
    icon: ArrowReloadHorizontalIcon,
    title: "Easy exchanges & returns",
    body: "Policy terms apply · to be confirmed",
  },
  {
    icon: PaletteIcon,
    title: "Expert fit & colour help",
    body: "Free virtual or studio consultation",
  },
  {
    icon: CreditCardIcon,
    title: "Wear now, pay later",
    body: "Flexible financing options",
  },
];

export default function Benefits() {
  return (
    <section className="benefits2">
      <div className="wrap benefits2-grid">
        {ITEMS.map((it) => (
          <div className="benefit" key={it.title}>
            <span className="benefit-ic" aria-hidden="true">
              <HugeiconsIcon icon={it.icon} size={24} strokeWidth={1.6} />
            </span>
            <div className="benefit-tx">
              <b>{it.title}</b>
              <span>{it.body}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
