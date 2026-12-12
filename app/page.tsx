import HomeHero from "@/components/HomeHero";
import { Collection, TrustLine, FindMyHair, MedicalSupport } from "@/components/v5/HomeStory";
import Signatures from "@/components/v5/Signatures";
import { BimzStory, Journal, Consult, Contact, Footer } from "@/components/v5/HomeClose";
import Film from "@/components/v5/Film";
import Insider from "@/components/v5/Insider";
import ConsultChoice from "@/components/v5/ConsultChoice";
import ReviewsSection from "@/components/home/ReviewsSection";

export const dynamic = "force-dynamic"; // shows live Shopify products

/* Home page (v5). Order per the launch checklist: hero → Explore the
   Collections → one slim trust line → Featured Wigs → Not sure where to start
   → … (the "Your first fitting" teaser was removed 12 Dec; the full journey is on /consult). The cap comparison now
   lives on /size-guide and the full story on /our-story.
   AppChrome skips its shared header and footer on "/". */
export default function Page() {
  return (
    <section className="view v5page">
      <HomeHero />
      <Collection />
      <TrustLine />
      <Signatures />
      <FindMyHair />
      <ConsultChoice />
      <MedicalSupport />
      <BimzStory />
      {/* Only renders when staff have published real reviews. */}
      <ReviewsSection />
      <Journal />
      <Film />
      <Consult />
      <Insider />
      <Contact />
      <Footer />
    </section>
  );
}
