"use client";
import type * as React from "react";
// Scena 3D twarzy Nexus Ziko: pełnoekranowy Canvas — tło z głębią (cząstki bokeh, obwody, sieć), głowa ze „szklaną"
// skórą i siecią neuronową, postprocessing (bloom, winieta, ziarno). Amplituda mowy czytana przez ref; model głowy
// zależny od płci asystenta.
import { Canvas } from "@react-three/fiber";
import { Efekty, NexusFace, Tlo } from "@nexus-ziko/face";
import type { Emocja, PlecAsystenta, StanAsystenta } from "@nexus-ziko/contracts";

// Adresy modeli głowy (glTF z kluczami kształtu) dla płci; pusty = twarz proceduralna. Zmienne budowy, nie kod sztywny.
const MODELE: Record<PlecAsystenta, string> = {
  m: process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODEL_URL ?? "",
  k: process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODEL_URL_F ?? "",
};

export function SceneTwarz({
  stan,
  plec,
  poziomUstRef,
  emocja = null,
}: {
  stan: StanAsystenta;
  plec: PlecAsystenta;
  poziomUstRef: { current: number };
  emocja?: (Emocja & { ts: number }) | null;
}): React.JSX.Element {
  const ograniczonyRuch =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // brak modelu damskiego = model męski (do czasu dostarczenia artefaktu glowa-k.glb)
  const modelUrl = MODELE[plec] || MODELE.m;
  return (
    <Canvas
      className="nexus-scena"
      style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh", zIndex: 0 }}
      // zbliżenie filmowe: oczy w górnej trzeciej kadru, korpus schodzi pod dolną krawędź
      camera={{ position: [0, 0.34, 2.75], fov: 34 }}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", toneMapping: 3, toneMappingExposure: 1.05 }}
      dpr={[1, 1.75]}
    >
      <color attach="background" args={["#05070d"]} />
      <Tlo stan={stan} />
      <NexusFace
        key={modelUrl}
        stan={stan}
        poziomUstRef={poziomUstRef}
        emocja={emocja}
        zrodlo={modelUrl ? "gltf" : "procedural"}
        {...(modelUrl ? { modelUrl } : {})}
      />
      <Efekty stan={stan} wlaczone={!ograniczonyRuch} />
    </Canvas>
  );
}
