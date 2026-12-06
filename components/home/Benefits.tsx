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
    title: "New to wigs and toppers?",
    body: (
      <>
        <Link href="/faq">Start with our FAQs</Link>
      </>
    ),
  },
  {
    icon: ArrowReloadHorizontalIcon,
    title: "Easy exchanges & returns",
    body: <Link href="/policies/returns">Read the returns policy</Link>,
  },
  {
    icon: PaletteIcon,
    title: "Expert fit & colour help",
    body: <Link href="/consult">Explore a virtual or studio consultation</Link>,
  },
  {
    icon: CreditCardIcon,
    title: "Insurance & payment guidance",
    body: <Link href="/policies/insurance-guide">Read the payment guide</Link>,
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
