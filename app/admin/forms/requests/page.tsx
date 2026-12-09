import { redirect } from "next/navigation";

/* Estimate requests now live on their own pages (/admin/builds/<id>) and in
   the Custom builds list. Old links keep working. */
export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  redirect(open && /^[0-9a-f-]{36}$/i.test(open) ? `/admin/builds/${open}` : "/admin/consultations?view=builds");
}
