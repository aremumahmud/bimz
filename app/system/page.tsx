import { redirect } from "next/navigation";

/* Retired: this was the original mock-up's design-system reference page
   (old purple palette). Not for customers — send visitors home. */
export default function Page() {
  redirect("/");
}
