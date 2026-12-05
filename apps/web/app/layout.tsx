// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/app/layout.tsx
// Responsibility:   Root layout: loads fonts, global styles and wraps pages in the i18n, auth, toast and settings providers.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import type * as React from "react";
import "@nexus-pulse/ui/tokens.css";
import "./globals.css";
import "./app.css";
import type { Metadata, Viewport } from "next";
import { Figtree, JetBrains_Mono } from "next/font/google";
import { AppProviders } from "@/state/providers";

// Logotyp i interfejs używają kroju Figtree rodziny Danaco Nexus, a dane i kod kroju JetBrains Mono.
const figtree = Figtree({ subsets: ["latin", "latin-ext"], variable: "--nexus-font-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--nexus-font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Nexus Pulse — Twój głos. Żywa odpowiedź.",
  description: "Rozmawiaj głosem z AI. Animacja reaguje na każde słowo.",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Nexus Pulse" },
};

export const viewport: Viewport = {
  themeColor: "#05070D",
  width: "device-width",
  initialScale: 1,
  // Powiększanie nie jest blokowane (WCAG 1.4.4), a scena 3D i tak wypełnia ekran przez position: fixed.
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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
