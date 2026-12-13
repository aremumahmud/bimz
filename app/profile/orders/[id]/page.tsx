import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getOrderForUser } from "@/lib/orderDetail";
import OrderView from "./OrderView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your order — Bimz Hair", robots: { index: false, follow: false } };

/* My Bimz → Orders → one order: progress, pieces, delivery, tracking and the
   price breakdown. Only the order's owner can open it (lib/orderDetail.ts). */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/login?next=${encodeURIComponent(`/profile/orders/${id}`)}`);

  const order = await getOrderForUser(id, { id: data.user.id, email: data.user.email, emailConfirmed: Boolean(data.user.email_confirmed_at) });
  if (!order) notFound();

  return <OrderView order={order} />;
}
