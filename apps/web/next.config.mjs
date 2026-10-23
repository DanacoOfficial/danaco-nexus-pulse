import withSerwistInit from "@serwist/next";

// PWA z automatyczną aktualizacją (Serwist). Sterowane flagą: przy wyłączonej funkcji service worker nie jest wpinany.
const pwaWlaczone = process.env.DANACO_NEXUS_ZIKO_FEATURE_PWA_AUTOUPDATE !== "false";

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: !pwaWlaczone,
  reloadOnOnline: true,
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  transpilePackages: ["@nexus-ziko/contracts", "@nexus-ziko/core", "@nexus-ziko/ui", "@nexus-ziko/voice", "@nexus-ziko/viz"],
  webpack: (config) => {
    // pakiety workspace importują sąsiednie pliki z rozszerzeniem .js (NodeNext); webpack ma je mapować na źródła TS
    config.resolve.extensionAlias = { ...config.resolve.extensionAlias, ".js": [".ts", ".tsx", ".js"] };
    return config;
  },
  env: {
    NEXUS_ZIKO_PUBLIC_API_URL: process.env.NEXUS_ZIKO_PUBLIC_API_URL ?? "",
    NEXT_PUBLIC_NEXUS_ZIKO_INTRO: process.env.DANACO_NEXUS_ZIKO_FEATURE_INTRO_ANIMATION === "false" ? "false" : "true",
  },
};

export default withSerwist(nextConfig);
