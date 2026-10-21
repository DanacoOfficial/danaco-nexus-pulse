"use client";
// Scena 3D twarzy Nexus Ziko. Pełnoekranowy Canvas z proceduralną twarzą AI; amplituda mowy czytana przez ref.
import { Canvas } from "@react-three/fiber";
import { NexusFace } from "@nexus-ziko/face";
import type { StanAsystenta } from "@nexus-ziko/contracts";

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
      <ambientLight intensity={0.3} />
      <NexusFace stan={stan} poziomUstRef={poziomUstRef} />
    </Canvas>
  );
}
