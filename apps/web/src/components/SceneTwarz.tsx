"use client";
import type * as React from "react";
// Scena 3D twarzy Nexus Ziko: pełnoekranowy Canvas — tło z głębią (cząstki bokeh, obwody, sieć), głowa AI („szklana”
// skóra z siecią na krawędziach), postprocessing (głębia ostrości na oczach, bloom, ziarno). Tryb twarzy ze zmiennej
// NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODE: „arkit” (domyślny; głowa ARKit z TalkingHead, usta z wizem) albo „gltf” (model
// z kluczami kształtu). Płeć bez głowy ARKit i błąd wczytania ARKit → model glTF. Sygnały rozmowy czytane przez ref.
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
  OCZY_ARKIT,
  Tlo,
  UKLAD_TLA_ARKIT,
  type GeometriaGlowy,
  type SygnalyTwarzy,
} from "@nexus-ziko/face";
import type { Emocja, PlecAsystenta, StanAsystenta } from "@nexus-ziko/contracts";

const TRYB = process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODE === "gltf" ? "gltf" : "arkit";
/** punkt ostrości (oczy) głowy ARKit w świecie sceny */
const OCZY_ARKIT_V = new Vector3(...OCZY_ARKIT);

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
  // geometria głowy ARKit zmierzona na wczytanym modelu (Ona i On mają inny wzrost i fryzurę); do tego czasu wzorcowa
  const [glowaArkit, setGlowaArkit] = useState<GeometriaGlowy>(GLOWA_ARKIT);
  const gltfUrl = MODELE_GLTF[plec] || MODELE_GLTF.m;
  const arkitUrl = TRYB === "arkit" && !bezArkit[plec] ? MODELE_ARKIT[plec] : "";
  const zrodlo = arkitUrl ? "arkit" : gltfUrl ? "gltf" : "procedural";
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
      <KadrKamery glowa={zrodlo === "arkit" ? glowaArkit : GLOWA_GLTF} />
      {zrodlo === "arkit" ? (
        // głowa ARKit jest w metrach — tło (projektowane dla głowy ≈ 1,5 jednostki) w jej skali, oczy w oczach tła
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
