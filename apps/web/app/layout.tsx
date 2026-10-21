import "@nexus-ziko/ui/tokens.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--nexus-font-sans", display: "swap" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--nexus-font-display", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--nexus-font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Nexus Ziko — głosowy asystent AI",
  description: "Pytaj o co chcesz — nie ma tematów tabu. Żywy, głosowy asystent AI z twarzą.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Nexus Ziko" },
  icons: {
    icon: [{ url: "/ikony/sygnet.svg", type: "image/svg+xml" }],
    apple: [{ url: "/ikony/ikona-192.png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#05070D",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }): JSX.Element {
  return (
    <html lang="pl" className={`${inter.variable} ${display.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
