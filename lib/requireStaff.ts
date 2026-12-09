import "server-only";
import { redirect } from "next/navigation";
import { getStaffUser, type StaffUser } from "@/lib/authz";

/** Call at the top of every admin page: layouts alone don't protect pages
 *  (they aren't re-run on every navigation and render in parallel). */
export async function requireStaff(): Promise<StaffUser> {
  const staff = await getStaffUser();
  if (!staff) redirect("/login?next=/admin");
  return staff;
}
