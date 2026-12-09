import { redirect } from "next/navigation";

/* Retired: the mock-up medical builder. The custom wig builder (/builder)
   covers medical pieces (step 1 · "Medical & hair loss support"). */
export default function Page() {
  redirect("/builder");
}
