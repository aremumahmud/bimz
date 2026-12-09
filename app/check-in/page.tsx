import { redirect } from "next/navigation";

/* Retired: an old five-day check-in page that sent nothing and wasn't linked
   anywhere. The real check-in is the emailed private link (/aftercare/[token]),
   and clients' aftercare lives in My Bimz. */
export default function Page() {
  redirect("/profile?tab=aftercare");
}
