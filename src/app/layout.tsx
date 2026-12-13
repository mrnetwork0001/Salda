import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Salda — Borderless Diaspora Treasury on Fiber Network",
  description:
    "Instant Europe ↔ Nigeria micro-support, HTLC milestone escrow, and Ajo/Esusu savings circles powered by Nervos Fiber Network.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-emerald-500/30">{children}</body>
    </html>
  );
}
