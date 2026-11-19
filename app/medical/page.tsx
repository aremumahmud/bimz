import MedicalIntro from "@/components/medical/MedicalIntro";
import MedicalShop from "@/components/medical/MedicalShop";
import {
  HowWeHelp,
  MedicalBuilderBand,
  ExpectBand,
  NoteFromBimz,
  Aftercare,
  MedicalFAQ,
} from "@/components/medical/MedicalSections";
import { getProductsByCategory } from "@/lib/catalog";

export const revalidate = 300;

export default async function Page() {
  const products = await getProductsByCategory("medical");
  return (
    <section className="view">
      <MedicalIntro />
      <MedicalShop products={products} />
      <HowWeHelp />
      <ExpectBand />
      <MedicalBuilderBand />
      <NoteFromBimz />
      <Aftercare />
      <MedicalFAQ />
    </section>
  );
}
