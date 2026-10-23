"use client";
import type * as React from "react";
// Scena 3D twarzy: tło z głębią, głowa AI, postprocessing. Tryb z NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODE: „arkit” (domyślny)
// albo „gltf”; brak lub błąd głowy ARKit → model glTF.
import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Vector3 } from "three";
import {
  Efekty,
  GLOWA_ARKIT,
  GLOWA_GLTF,
  GranicaBledu,
  KadrKamery,
  NexusFace,
  RobotPortrait,
  type PortraitMarks,
  OCZY_ARKIT,
  Tlo,
  UKLAD_TLA_ARKIT,
  type GeometriaGlowy,
  type SygnalyTwarzy,
} from "@nexus-ziko/face";
import type { Emocja, PlecAsystenta, StanAsystenta } from "@nexus-ziko/contracts";

const MODE_ENV = process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODE;
const TRYB = MODE_ENV === "gltf" ? "gltf" : "arkit";
const PORTRAIT = MODE_ENV === "portret";
const PORTRAIT_URLS: Record<PlecAsystenta, [string, string, string]> = {
  m: ["/face/portret-m.webp", "/face/glebia-m.webp", "/face/przeplyw-m.png"],
  k: ["/face/portret-k.webp", "/face/glebia-k.webp", "/face/przeplyw-k.png"],
};
// położenie oczu i ust na portrecie (współrzędne obrazu od lewego dolnego rogu)
const PORTRAIT_MARKS: Record<PlecAsystenta, PortraitMarks> = {
  m: { eyeLeftX: 0.422, eyeRightX: 0.598, eyeY: 0.631, mouthX: 0.514, mouthY: 0.315 },
  k: { eyeLeftX: 0.434, eyeRightX: 0.594, eyeY: 0.605, mouthX: 0.516, mouthY: 0.353 },
};
/** punkt ostrości (oczy) głowy ARKit w świecie sceny */
const OCZY_ARKIT_V = new Vector3(...OCZY_ARKIT);
// duża twarz: głowa ok. 4/5 kadru
const HEAD_FRAME_ARKIT = { wysokoscGlowy: 0.8, szerokoscGlowy: 0.92 };

// Adresy modeli głowy dla płci. Zmienne budowy (next.config), nie kod sztywny.
const MODELE_GLTF: Record<PlecAsystenta, string> = {
  m: process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODEL_URL ?? "",
  k: process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODEL_URL_F ?? "",
};
const MODELE_ARKIT: Record<PlecAsystenta, string> = {
  m: process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_ARKIT_URL ?? "",
  k: process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_ARKIT_URL_F ?? "",
};

export function SceneTwarz({
  stan,
  plec,
  poziomUstRef,
  sygnaly,
  emocja = null,
}: {
  stan: StanAsystenta;
  plec: PlecAsystenta;
  poziomUstRef: { current: number };
  sygnaly: SygnalyTwarzy;
  emocja?: (Emocja & { ts: number }) | null;
}): React.JSX.Element {
  const ograniczonyRuch =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // płeć, dla której głowa ARKit się nie wczytała — zostaje na modelu glTF do przeładowania strony
  const [bezArkit, setBezArkit] = useState<Partial<Record<PlecAsystenta, boolean>>>({});
  // geometria głowy zmierzona na wczytanym modelu; do tego czasu wzorcowa
  const [glowaArkit, setGlowaArkit] = useState<GeometriaGlowy>(GLOWA_ARKIT);
  const gltfUrl = MODELE_GLTF[plec] || MODELE_GLTF.m;
  const arkitUrl = TRYB === "arkit" && !bezArkit[plec] ? MODELE_ARKIT[plec] : "";
  const zrodlo = arkitUrl ? "arkit" : gltfUrl ? "gltf" : "procedural";
  if (PORTRAIT) {
    const [mapUrl, depthUrl, flowUrl] = PORTRAIT_URLS[plec] ?? PORTRAIT_URLS.m;
    return (
      <Canvas className="nexus-scena" style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh", zIndex: 0 }} gl={{ antialias: false, alpha: false }} dpr={[1, 1.5]}>
        <GranicaBledu nazwa="portretu 3D">
          <RobotPortrait key={plec} stan={stan} mapUrl={mapUrl} depthUrl={depthUrl} flowUrl={flowUrl} levelRef={poziomUstRef} signals={sygnaly} marks={PORTRAIT_MARKS[plec] ?? PORTRAIT_MARKS.m} emocja={emocja} />
        </GranicaBledu>
        <Efekty stan={stan} wlaczone={!ograniczonyRuch} />
      </Canvas>
    );
  }
  return (
    <Canvas
      className="nexus-scena"
      style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh", zIndex: 0 }}
      // ogniskowa „portretowa” (wąskie pole widzenia, bez zniekształceń twarzy); położenie kamery liczy KadrKamery
      camera={{ position: [0, 0.3, 7], fov: 24 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance", toneMapping: 4, toneMappingExposure: 1.05 }}
      dpr={[1, 1.75]}
    >
      <color attach="background" args={["#05070d"]} />
      {zrodlo === "arkit" ? <KadrKamery glowa={glowaArkit} opcje={HEAD_FRAME_ARKIT} /> : <KadrKamery glowa={GLOWA_GLTF} />}
      {zrodlo === "arkit" ? (
        // głowa ARKit w metrach — tło w jej skali
        <group scale={UKLAD_TLA_ARKIT.skala} position={UKLAD_TLA_ARKIT.pozycja}>
          <Tlo stan={stan} />
        </group>
      ) : (
        <Tlo stan={stan} />
      )}
      {/* osobny komponent (klucz) na płeć i źródło; błąd twarzy → twarz glTF zamiast awarii strony */}
      <GranicaBledu
        key={`${plec}:${zrodlo}:${arkitUrl || gltfUrl}`}
        nazwa="twarzy 3D"
        zapas={
          gltfUrl ? (
            <NexusFace stan={stan} plec={plec} poziomUstRef={poziomUstRef} emocja={emocja} sygnaly={sygnaly} zrodlo="gltf" modelUrl={gltfUrl} />
          ) : null
        }
      >
        <NexusFace
          stan={stan}
          plec={plec}
          poziomUstRef={poziomUstRef}
          emocja={emocja}
          sygnaly={sygnaly}
          zrodlo={zrodlo}
          modelUrl={zrodlo === "arkit" ? arkitUrl : gltfUrl}
          zapasowyModelUrl={gltfUrl}
          naZapas={() => setBezArkit((b) => ({ ...b, [plec]: true }))}
          naGeometrie={setGlowaArkit}
        />
      </GranicaBledu>
      {zrodlo === "arkit" ? (
        <Efekty stan={stan} wlaczone={!ograniczonyRuch} punkt={OCZY_ARKIT_V} zakresOstrosci={0.32} />
      ) : (
        <Efekty stan={stan} wlaczone={!ograniczonyRuch} />
      )}
    </Canvas>
  );
}
