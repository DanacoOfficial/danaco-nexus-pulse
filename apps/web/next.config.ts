import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import { WEB_VARIABLES, loadConfiguration, processSource } from "./src/lib/config";

// Konfiguracja budowy czyta zmienne wyłącznie przez moduł src/lib/config.ts; błędna wartość zatrzymuje budowę.
const source = processSource();
const configuration = loadConfiguration(source);

// PWA z automatyczną aktualizacją (Serwist). Sterowane flagą: przy wyłączonej funkcji service worker nie jest wpinany.
const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: !configuration.features.pwaAutoupdate,
  reloadOnOnline: true,
});

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  transpilePackages: [
    "@nexus-pulse/contracts",
    "@nexus-pulse/core",
    "@nexus-pulse/ui",
    "@nexus-pulse/voice",
    "@nexus-pulse/viz",
  ],
  webpack: (config) => {
    // pakiety workspace importują sąsiednie pliki z rozszerzeniem .js (NodeNext); webpack ma je mapować na źródła TS
    config.resolve.extensionAlias = { ...config.resolve.extensionAlias, ".js": [".ts", ".tsx", ".js"] };
    return config;
  },
  // wartości zmiennych aplikacji wstawiane do kodu przy budowie (puste = wartość domyślna z modułu konfiguracji)
  env: Object.fromEntries(WEB_VARIABLES.map((name) => [name, source[name] ?? ""])),
};

export default withSerwist(nextConfig);
