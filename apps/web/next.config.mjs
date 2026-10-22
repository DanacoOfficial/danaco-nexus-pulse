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
  transpilePackages: [
    "@nexus-ziko/contracts",
    "@nexus-ziko/core",
    "@nexus-ziko/ui",
    "@nexus-ziko/voice",
    "@nexus-ziko/face",
  ],
  env: {
    NEXUS_ZIKO_PUBLIC_API_URL: process.env.NEXUS_ZIKO_PUBLIC_API_URL ?? "",
    // twarz z modelu glTF tylko przy włączonej fladze i podanym adresie modelu (artefakt build/face-3d projektu);
    // pusty adres = twarz proceduralna
    NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODEL_URL:
      process.env.DANACO_NEXUS_ZIKO_FEATURE_FACE_3D === "false" ? "" : (process.env.NEXUS_ZIKO_FACE_MODEL_URL ?? ""),
    NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODEL_URL_F:
      process.env.DANACO_NEXUS_ZIKO_FEATURE_FACE_3D === "false" ? "" : (process.env.NEXUS_ZIKO_FACE_MODEL_URL_F ?? ""),
    // tryb twarzy: „arkit” (domyślny; głowa ARKit + TalkingHead, usta z wizem) albo „gltf” (model z kluczami kształtu);
    // głowy ARKit to artefakty build/face-3d/dist kopiowane do public/face (puste = ta płeć używa modelu glTF)
    NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODE:
      process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODE ?? process.env.NEXUS_ZIKO_FACE_MODE ?? "arkit",
    NEXT_PUBLIC_NEXUS_ZIKO_FACE_ARKIT_URL_F:
      process.env.DANACO_NEXUS_ZIKO_FEATURE_FACE_3D === "false" ? "" : (process.env.NEXUS_ZIKO_FACE_ARKIT_URL_F ?? ""),
    NEXT_PUBLIC_NEXUS_ZIKO_FACE_ARKIT_URL:
      process.env.DANACO_NEXUS_ZIKO_FEATURE_FACE_3D === "false" ? "" : (process.env.NEXUS_ZIKO_FACE_ARKIT_URL ?? ""),
    NEXT_PUBLIC_NEXUS_ZIKO_DEFAULT_GENDER: process.env.NEXUS_ZIKO_DEFAULT_GENDER === "k" ? "k" : "m",
    NEXT_PUBLIC_NEXUS_ZIKO_INTRO: process.env.DANACO_NEXUS_ZIKO_FEATURE_INTRO_ANIMATION === "false" ? "false" : "true",
  },
};

export default withSerwist(nextConfig);
