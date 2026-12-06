import Link from "next/link";

export const metadata = { title: "FAQs — Bimz Hair" };

type QA = { q: string; a: string; next?: { href: string; label: string } };
type Group = { title: string; items: QA[] };

const GROUPS: Group[] = [
  {
    title: "Getting started",
    items: [
      { q: "Are your wigs made from human hair?", a: "Our human hair collection is designed to give you a natural appearance, beautiful movement and versatile styling options." },
      { q: "Are your wigs glueless?", a: "We specialize in glueless wigs that are comfortable, secure and easy to wear without the need for glue or adhesive." },
      { q: "Will my wig look natural?", a: "Absolutely! We pay special attention to natural-looking hairlines, realistic partings and hair density to help you achieve a seamless look." },
      { q: "I have never worn a wig before. Can you help me?", a: "Of course! We guide first-time wig wearers through selecting, wearing, styling and caring for their wigs. You don't need any previous experience.", next: { href: "/guide", label: "Find your starting point" } },
      { q: "How long will my wig last?", a: "The lifespan of your wig depends on how frequently you wear it and how well you care for it. With proper maintenance, a quality human hair wig can last for years." },
    ],
  },
  {
    title: "Medical wigs & hair loss",
    items: [
      { q: "Do you provide wigs for women experiencing medical hair loss?", a: "Yes! We cater to women experiencing hair loss due to chemotherapy, alopecia, hormonal changes, thyroid conditions, lupus and other causes of hair loss.", next: { href: "/medical", label: "Explore Medical & Hair-Loss Support" } },
      { q: "Do I need to shave my hair to wear a wig?", a: "No. You can wear a wig whether you have a full head of hair, thinning hair, partial hair loss or complete hair loss." },
      { q: "What is the difference between a wig and a hair topper?", a: "A wig provides full head coverage, while a hair topper is designed to cover specific areas of thinning or hair loss and blend with your existing hair." },
      { q: "Can I use my health insurance to purchase a medical wig?", a: "Some health insurance plans provide coverage or reimbursement for medical wigs, also known as cranial prostheses. Coverage varies by provider and individual policy. Please contact us for assistance with the documentation required for your claim.", next: { href: "/policies/insurance-guide", label: "Read the insurance and payment guide" } },
      { q: "Are your wigs suitable for sensitive scalps?", a: "We offer wig options designed with comfort in mind, particularly for individuals experiencing medical hair loss or scalp sensitivity. During your consultation, we can help you explore suitable options." },
    ],
  },
  {
    title: "Consultations & fittings",
    items: [
      { q: "What happens during a wig consultation?", a: "During your consultation, we discuss your needs, lifestyle, hair loss concerns and personal preferences. You will receive personalized guidance on selecting the right wig or topper, including colour, texture, length, fit and styling.", next: { href: "/consult", label: "See the Bimz consultation experience" } },
      { q: "Where are you located?", a: "You can book in-person consultations by appointment in Frisco, Texas, and Oakville, Ontario. Virtual consultations are also available.", next: { href: "/consult", label: "See Frisco, Oakville and online consultation options" } },
      { q: "Do you offer private consultations?", a: "Yes. We understand how personal hair loss can be and provide a comfortable, discreet and supportive consultation experience." },
      { q: "Do you offer virtual consultations?", a: "Yes. From home, we can help you compare wigs and toppers, measure for fit, and choose a cap, colour, length, texture and density. We can also walk you through styling and care.", next: { href: "/booking?type=virtual", label: "Book a virtual consultation" } },
      { q: "Can I bring someone along to my consultation?", a: "Absolutely! You are welcome to bring a loved one for support as you explore your options." },
      { q: "Am I obligated to purchase a wig after my consultation?", a: "No. Our goal is to help you make an informed decision and find a solution that feels right for you." },
    ],
  },
  {
    title: "Online shopping & orders",
    items: [
      { q: "Can I purchase a wig online without booking a consultation?", a: "Absolutely! You can shop directly on our website. If you are unsure about sizing, colour or which wig to choose, we are happy to assist you before placing your order.", next: { href: "/fashion#fash-shop", label: "Explore wigs and toppers" } },
      { q: "How do I know my correct wig size?", a: "We can guide you through measuring your head to help you select the appropriate wig cap size.", next: { href: "/size-guide", label: "Open the size guide" } },
      { q: "Do you offer customized wigs?", a: "Yes. We offer customization options based on your preferred colour, length, texture, style and individual needs, subject to availability.", next: { href: "/builder", label: "Explore the custom wig builder" } },
      { q: "When will my ready-to-ship order ship?", a: "Ready-to-ship orders ship within three days of purchase. This is the shipping date, not the delivery date." },
      { q: "Do you ship internationally?", a: "Yes! We ship worldwide, including Canada and the United States. Wherever you are, you can shop our beautiful collection of wigs and hair toppers online and have your order delivered to you." },
      { q: "What is your return policy?", a: "Eligible items may be returned within five days, subject to our return policy. Items must be in their original, pristine and unworn condition. Please review our full return policy before purchasing.", next: { href: "/policies/returns", label: "Read the full returns policy" } },
    ],
  },
  {
    title: "Wig care & maintenance",
    items: [
      { q: "Can I wash and style my wig?", a: "Yes. Our human hair wigs can be washed and styled using appropriate hair care products and recommended techniques." },
      { q: "Can I use heat on my human hair wig?", a: "Yes. However, we recommend using a heat protectant and moderate temperatures to preserve the quality and longevity of the hair." },
      { q: "Can I sleep or swim in my wig?", a: "We recommend removing your wig before sleeping or swimming to minimize tangling, friction and unnecessary damage." },
      { q: "Do you provide after-sales support?", a: "Yes! Our relationship with you does not end after your purchase. We provide guidance on wig care, maintenance and available servicing options to help you get the most out of your investment.", next: { href: "/resources", label: "Find care and support resources" } },
    ],
  },
];

export default function Page() {
  return (
    <section className="view">
      <div className="wrap faqx">
        <div className="crumb"><Link href="/">Home</Link> &nbsp;/&nbsp; FAQs</div>
        <div className="faqx-head">
          <div className="eyebrow">Here to help</div>
          <h1>Frequently asked questions</h1>
          <p>Not sure where to start with wigs or hair toppers? We&apos;re here to help. 💕</p>
        </div>

        {GROUPS.map((g) => (
          <section className="faqx-group" key={g.title}>
            <h2>{g.title}</h2>
            <div className="faqx-list">
              {g.items.map((it) => (
                <details className="faqx-item" key={it.q}>
                  <summary>{it.q}</summary>
                  <p>{it.a}{it.next && <> <Link href={it.next.href}>{it.next.label}</Link></>}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <div className="faqx-cta">
          <h2>Still have questions?</h2>
          <p>Your hair journey is personal, and we are here to make it easier. 🤍 Whether you are experiencing hair loss, purchasing your very first wig or simply looking to elevate your everyday look, we are here to help you find the perfect fit.</p>
          <div className="faqx-cta-btns">
            <Link className="btn btn-purple" href="/consult">Explore consultations</Link>
            <Link className="btn btn-line" href="/fashion">Shop the collection</Link>
            <Link className="btn btn-line" href="mailto:hello@bimzhair.com">Email us for help</Link>
          </div>
          <p className="faqx-sign">Beautiful hair. Renewed confidence. Your own kind of beauty.</p>
        </div>
      </div>
    </section>
  );
}
