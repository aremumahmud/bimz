import { redirect } from "next/navigation";
import Link from "next/link";
import { getStaffUser } from "@/lib/authz";
import AdminNav from "@/components/admin/AdminNav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStaffUser();
  if (!staff) redirect("/login?next=/admin");

  return (
    <div className="adm">
      <aside className="adm-side">
        <Link href="/admin" className="adm-brand">
          <img src="/images/bimz-logo.avif" alt="Bimz Hair" />
          <span>Admin</span>
        </Link>
        <AdminNav />
        <div className="adm-side-foot">
          <span className="adm-who">{staff.email}</span>
          <span className="adm-role">{staff.role}</span>
          <Link href="/" className="adm-exit">
            ← Back to site
          </Link>
        </div>
      </aside>
      <main className="adm-main">{children}</main>
    </div>
  );
}
