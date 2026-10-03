import Link from "next/link";
import CreateOrderForm from "@/components/admin/CreateOrderForm";

export const dynamic = "force-dynamic";

export default function NewOrderPage() {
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
