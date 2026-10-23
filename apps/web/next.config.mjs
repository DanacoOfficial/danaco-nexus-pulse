import withSerwistInit from "@serwist/next";

// PWA z automatyczną aktualizacją (Serwist). Sterowane flagą: przy wyłączonej funkcji service worker nie jest wpinany.
const pwaWlaczone = process.env.DANACO_NEXUS_PULSE_FEATURE_PWA_AUTOUPDATE !== "false";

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
  transpilePackages: ["@nexus-pulse/contracts", "@nexus-pulse/core", "@nexus-pulse/ui", "@nexus-pulse/voice", "@nexus-pulse/viz"],
  webpack: (config) => {
    // pakiety workspace importują sąsiednie pliki z rozszerzeniem .js (NodeNext); webpack ma je mapować na źródła TS
    config.resolve.extensionAlias = { ...config.resolve.extensionAlias, ".js": [".ts", ".tsx", ".js"] };
    return config;
  },
  env: {
    NEXUS_PULSE_PUBLIC_API_URL: process.env.NEXUS_PULSE_PUBLIC_API_URL ?? "",
    NEXT_PUBLIC_NEXUS_PULSE_INTRO: process.env.DANACO_NEXUS_PULSE_FEATURE_INTRO_ANIMATION === "false" ? "false" : "true",
  },
};

export default withSerwist(nextConfig);
