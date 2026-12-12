import type { Metadata } from "next";
import "./globals.css";
import AppChrome from "@/components/AppChrome";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import { SavedProvider } from "@/context/SavedContext";
import { ClientProvider } from "@/context/ClientContext";

export const metadata: Metadata = {
  title: "Bimz Hair — Luxury Hair. Personal Guidance.",
  description:
    "Beautiful 100% human-hair wigs, toppers and custom pieces — with a real person guiding you from first question to perfect fit. Frisco, Texas and Oakville, Ontario.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,400&family=Jost:wght@300;400;500;600&family=Pinyon+Script&display=swap"
        />
      </head>
      <body>
        <AuthProvider>
          <ClientProvider>
            <SavedProvider>
              <CartProvider>
                <AppChrome>{children}</AppChrome>
              </CartProvider>
            </SavedProvider>
          </ClientProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
