import Link from "next/link";
import CreateOrderForm from "@/components/admin/CreateOrderForm";
import { requireStaff } from "@/lib/requireStaff";

export const dynamic = "force-dynamic";

export default async function NewOrderPage() {
  await requireStaff();
  return (
    <div className="adm-page">
      <div className="adm-tabs"><Link href="/admin/orders">← Orders</Link></div>
      <header className="adm-head">
        <h1>Create an order</h1>
        <p>Builds a secure Shopify invoice, emails the customer to pay, and invites them to set up an account.</p>
      </header>
      <CreateOrderForm />
    </div>
  );
}
