import PipelineBoard from "@/components/admin/PipelineBoard";
import { getPipelineCards } from "@/lib/admin/pipelineData";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

/* Pipeline: consultations, aftercare visits and custom builds as boards.
   Staff move cards between statuses; where it helps, the client is emailed. */
export default async function PipelinePage() {
  await requireStaff();
  const cards = await getPipelineCards().catch(() => []);
  return (
    <div className="adm-page adm-page-wide">
      <header className="adm-head">
        <h1>Pipeline</h1>
        <p>Move consultations, aftercare visits and custom builds through their stages. You choose when the client is emailed.</p>
      </header>
      <PipelineBoard cards={cards} />
    </div>
  );
}
