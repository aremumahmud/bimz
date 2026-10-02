import { Suspense } from "react";
import BookingView from "./BookingView";

export const metadata = { title: "Book a consultation — Bimz Hair" };

export default function Page() {
  return (
    <Suspense fallback={<section className="view" />}>
      <BookingView />
    </Suspense>
  );
}
