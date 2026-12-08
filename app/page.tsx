import HomeHero from "@/components/HomeHero";
import {
  Ticker,
  PromiseChapter,
  Fitting,
  Colours,
  Collection,
  FindMyHair,
  MedicalSupport,
  CapLab,
} from "@/components/v5/HomeStory";
import Signatures from "@/components/v5/Signatures";
import { Origin, Journal, Consult, Contact, Footer } from "@/components/v5/HomeClose";
import Film from "@/components/v5/Film";
import Insider from "@/components/v5/Insider";
import ConsultChoice from "@/components/v5/ConsultChoice";
import ReviewsSection from "@/components/home/ReviewsSection";

/* Home page — the "v5" design from the Bimz canvas, section for section.
   AppChrome skips its shared header and footer stack on "/", because this page
   renders its own (hero masthead above, Film/Insider/Contact/Footer below). */
export default function Page() {
  return (
    <section className="view v5page">
      <HomeHero />
       <Ticker />
      {/* <Colours /> */}
      <Collection />
     
      <PromiseChapter />
      <Fitting />
      <FindMyHair />
      <ConsultChoice />
      <MedicalSupport />
      <Signatures />
      <CapLab />
      <Origin />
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
