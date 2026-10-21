"use client";
// Scena 3D twarzy Nexus Ziko. Pełnoekranowy Canvas z proceduralną twarzą AI; amplituda mowy czytana przez ref.
import { Canvas } from "@react-three/fiber";
import { NexusFace } from "@nexus-ziko/face";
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
  return (
    <Canvas
      className="nexus-scena"
      style={{ position: "fixed", inset: 0, width: "100vw", height: "100dvh", zIndex: 0 }}
      camera={{ position: [0, 0, 4], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      dpr={[1, 2]}
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[2, 3, 4]} intensity={1.1} color="#dff7ff" />
      <directionalLight position={[-3, -1, 2]} intensity={0.4} color="#7b5cff" />
      <NexusFace
        stan={stan}
        poziomUstRef={poziomUstRef}
        zrodlo={MODEL_URL ? "gltf" : "procedural"}
        {...(MODEL_URL ? { modelUrl: MODEL_URL } : {})}
      />
    </Canvas>
  );
}
