import { Suspense } from "react";
import LoginView from "./LoginView";

export const metadata = { title: "Sign in — Bimz Hair" };

export default function Page() {
  return (
    <Suspense fallback={<section className="view" />}>
      <LoginView />
    </Suspense>
  );
}
