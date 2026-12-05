// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/web/next.config.ts
// Responsibility:   Next.js build configuration: standalone output, workspace packages, PWA plugin and build-time values read through src/lib/config.ts.
// Dependencies:     none
// Author:           Danaco Official
// Version:          0.1.0
// License:          see the LICENSE file or https://www.danaco-group.pl

import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";
import { WEB_VARIABLES, loadConfiguration, processSource } from "./src/lib/config";

// Konfiguracja budowy czyta zmienne wyłącznie przez moduł src/lib/config.ts; błędna wartość zatrzymuje budowę.
const source = processSource();
const configuration = loadConfiguration(source);

// Aplikacja PWA aktualizuje się automatycznie dzięki Serwist. Flaga steruje funkcją: przy wyłączonej funkcji service worker nie jest wpinany.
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
    // Pakiety workspace importują sąsiednie pliki z rozszerzeniem .js (NodeNext), dlatego webpack ma je mapować na źródła TS.
    config.resolve.extensionAlias = { ...config.resolve.extensionAlias, ".js": [".ts", ".tsx", ".js"] };
    return config;
  },
  // Wartości zmiennych aplikacji są wstawiane do kodu przy budowie, a puste pole oznacza wartość domyślną z modułu konfiguracji.
  env: Object.fromEntries(WEB_VARIABLES.map((name) => [name, source[name] ?? ""])),
};

export default withSerwist(nextConfig);

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
