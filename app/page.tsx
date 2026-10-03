import HomeHero from "@/components/HomeHero";
import Benefits from "@/components/home/Benefits";
import PathChooser from "@/components/home/PathChooser";
import GuideBand from "@/components/home/GuideBand";
import Collections from "@/components/home/Collections";
import CustomBuilder from "@/components/home/CustomBuilder";
import ConsultOptions from "@/components/home/ConsultOptions";
import MedicalBand from "@/components/home/MedicalBand";
import FeaturedFilm from "@/components/home/FeaturedFilm";
import ReviewsSection from "@/components/home/ReviewsSection";
import About from "@/components/home/About";
import Location from "@/components/home/Location";

export default function Page() {
  return (
    <section className="view">
      <HomeHero />
      <Benefits />
      <PathChooser />
      <GuideBand />
      <Collections />
      <CustomBuilder />
      <ConsultOptions />
      <MedicalBand />
      <FeaturedFilm />
      <ReviewsSection />
      <About />
      <Location />
    </section>
  );
}
