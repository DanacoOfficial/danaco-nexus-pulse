"use client";
// Scena 3D twarzy Nexus Ziko: pełnoekranowy Canvas — tło z głębią (cząstki bokeh, obwody, sieć), głowa ze „szklaną"
// skórą i siecią neuronową, postprocessing (bloom, winieta, ziarno). Amplituda mowy czytana przez ref.
import { Canvas } from "@react-three/fiber";
import { Efekty, NexusFace, Tlo } from "@nexus-ziko/face";
import type { StanAsystenta } from "@nexus-ziko/contracts";

// Adres modelu głowy (glTF z kluczami kształtu); pusty = twarz proceduralna. Zmienna budowy, nie kod sztywny.
const MODEL_URL = process.env.NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODEL_URL ?? "";

export function SceneTwarz({
  stan,
  poziomUstRef,
}: {
  stan: StanAsystenta;
  poziomUstRef: { current: number };
}): JSX.Element {
  const ograniczonyRuch =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <Canvas
      className="nexus-scena"
      style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh", zIndex: 0 }}
      camera={{ position: [0, 0.05, 4.2], fov: 38 }}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", toneMapping: 3, toneMappingExposure: 1.05 }}
      dpr={[1, 1.75]}
    >
      <color attach="background" args={["#05070d"]} />
      <Tlo stan={stan} />
      <NexusFace
        stan={stan}
        poziomUstRef={poziomUstRef}
        zrodlo={MODEL_URL ? "gltf" : "procedural"}
        {...(MODEL_URL ? { modelUrl: MODEL_URL } : {})}
      />
      <Efekty stan={stan} wlaczone={!ograniczonyRuch} />
    </Canvas>
  );
}
