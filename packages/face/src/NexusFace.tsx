import type * as React from "react";
// @nexus-ziko/face — komponent animowanej twarzy AI (React Three Fiber). Domyślnie proceduralna „szklana" głowa
// z siatką neuronową, świecącymi oczami sterowanymi stanem i ustami sterowanymi amplitudą mowy; opcjonalnie model glTF.
import { Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Emocja, StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla } from "@nexus-ziko/ui";
import { fragmentShader, uniformyGlowy, vertexShader } from "./shader";
import { GltfFace } from "./GltfFace";

export interface WlasciwosciTwarzy {
  /** stan rozmowy — steruje kolorem i siłą świecenia */
  stan: StanAsystenta;
  /** referencja do poziomu otwarcia ust 0..1 (z amplitudy mowy); czytana co klatkę, bez przerenderowań */
  poziomUstRef: { current: number };
  /** źródło modelu: proceduralny (domyślny) albo wczytany glTF */
  zrodlo?: "procedural" | "gltf";
  modelUrl?: string;
  /** ostatni nastrój rozmowy (mimika, gesty, kolor oczu) z czasem odbioru */
  emocja?: (Emocja & { ts: number }) | null;
}

function kolorStanu(stan: StanAsystenta): THREE.Color {
  return new THREE.Color(stanySwiatla[stan].kolor);
}

function TwarzProceduralna({ stan, poziomUstRef }: WlasciwosciTwarzy): React.JSX.Element {
  const grupa = useRef<THREE.Group>(null);
  const szczeka = useRef<THREE.Mesh>(null);
  const lewe = useRef<THREE.MeshBasicMaterial>(null);
  const prawe = useRef<THREE.MeshBasicMaterial>(null);

  const material = useMemo(() => {
    const s = stanySwiatla[stan];
    const kolor = new THREE.Color(s.kolor);
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: uniformyGlowy([kolor.r, kolor.g, kolor.b], s.intensywnosc),
    });
    // materiał tworzony raz (pusta lista zależności celowo); kolor i czas aktualizowane w useFrame
  }, []);

  const wezly = useMemo(() => {
    const liczba = 220;
    const poz = new Float32Array(liczba * 3);
    for (let i = 0; i < liczba; i += 1) {
      const r = 1.6 + Math.random() * 1.6;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      poz[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      poz[i * 3 + 1] = r * Math.cos(phi);
      poz[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(poz, 3));
    return geom;
  }, []);

  useFrame((state, delta) => {
    const czas = state.clock.elapsedTime;
    const docelowy = kolorStanu(stan);
    const s = stanySwiatla[stan];
    const u = material.uniforms as Record<string, { value: unknown }>;
    u.uCzas!.value = czas;
    (u.uKolor!.value as number[])[0] = docelowy.r;
    (u.uKolor!.value as number[])[1] = docelowy.g;
    (u.uKolor!.value as number[])[2] = docelowy.b;
    u.uIntensywnosc!.value = s.intensywnosc;

    // oddech i ruch głowy: subtelny obrót, mocniejszy przy nasłuchu/mowie
    if (grupa.current) {
      const amp = stan === "mowa" ? 0.12 : stan === "nasluch" ? 0.08 : 0.04;
      grupa.current.rotation.y = Math.sin(czas * 0.5) * amp;
      grupa.current.rotation.x = Math.sin(czas * 0.33) * amp * 0.5;
    }
    // usta: otwarcie podąża za poziomem mowy
    if (szczeka.current) {
      const cel = 0.06 + poziomUstRef.current * 0.5;
      szczeka.current.scale.y = THREE.MathUtils.lerp(szczeka.current.scale.y, cel, Math.min(1, delta * 18));
    }
    // oczy: puls świecenia
    const puls = 0.6 + 0.4 * Math.sin(czas * s.puls * 2.0);
    if (lewe.current) lewe.current.color = docelowy.clone().multiplyScalar(1 + puls);
    if (prawe.current) prawe.current.color = docelowy.clone().multiplyScalar(1 + puls);
  });

  return (
    <group ref={grupa}>
      {/* głowa — ellipsoidalna „szklana" skóra z siatką neuronową */}
      <mesh material={material} scale={[1, 1.25, 1.05]}>
        <icosahedronGeometry args={[1, 6]} />
      </mesh>
      {/* oczy */}
      <mesh position={[-0.33, 0.12, 0.92]}>
        <sphereGeometry args={[0.1, 24, 24]} />
        <meshBasicMaterial ref={lewe} toneMapped={false} />
      </mesh>
      <mesh position={[0.33, 0.12, 0.92]}>
        <sphereGeometry args={[0.1, 24, 24]} />
        <meshBasicMaterial ref={prawe} toneMapped={false} />
      </mesh>
      {/* usta — skala pionowa z amplitudy mowy */}
      <mesh ref={szczeka} position={[0, -0.45, 0.92]} scale={[1, 0.06, 1]}>
        <boxGeometry args={[0.42, 0.5, 0.06]} />
        <meshBasicMaterial color={kolorStanu(stan)} toneMapped={false} transparent opacity={0.85} />
      </mesh>
      {/* węzły sieci neuronowej wokół głowy */}
      <points geometry={wezly}>
        <pointsMaterial color={kolorStanu(stan)} size={0.03} transparent opacity={0.7} toneMapped={false} />
      </points>
    </group>
  );
}

export function NexusFace(props: WlasciwosciTwarzy): React.JSX.Element {
  // Model glTF (męska głowa z kluczami kształtu) gdy podano adres; w przeciwnym razie twarz proceduralna.
  if (props.zrodlo === "gltf" && props.modelUrl) {
    return (
      <Suspense fallback={<TwarzProceduralna {...props} />}>
        <GltfFace url={props.modelUrl} stan={props.stan} poziomUstRef={props.poziomUstRef} emocja={props.emocja ?? null} />
      </Suspense>
    );
  }
  return <TwarzProceduralna {...props} />;
}
