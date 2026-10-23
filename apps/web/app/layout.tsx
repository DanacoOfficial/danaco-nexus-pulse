import type * as React from "react";
import "@nexus-pulse/ui/tokens.css";
import "./globals.css";
import "./app.css";
import type { Metadata, Viewport } from "next";
import { Figtree, JetBrains_Mono } from "next/font/google";
import { AppProviders } from "@/state/providers";

// Krój rodziny Danaco Nexus (logotyp i interfejs): Figtree; dane i kod: JetBrains Mono.
const figtree = Figtree({ subsets: ["latin", "latin-ext"], variable: "--nexus-font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--nexus-font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Nexus Pulse — Twój głos. Żywa odpowiedź.",
  description: "Rozmawiaj głosem z AI. Animacja reaguje na każde słowo.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Nexus Pulse" },
  icons: {
    icon: [
      { url: "/ikony/favicon.svg", type: "image/svg+xml" },
      { url: "/ikony/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/ikony/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/ikony/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#05070D",
  width: "device-width",
  initialScale: 1,
  // bez blokady powiększania (WCAG 1.4.4); scena 3D i tak wypełnia ekran przez position: fixed
};

export default function RootLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <html lang="pl" suppressHydrationWarning className={`${figtree.variable} ${mono.variable}`}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
