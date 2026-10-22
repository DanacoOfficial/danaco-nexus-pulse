import type * as React from "react";
// @nexus-ziko/face — komponent animowanej twarzy AI (React Three Fiber). Źródła: głowa ARKit z TalkingHead („arkit”,
// domyślna), model glTF z kluczami kształtu („gltf”, zapas przy błędzie ARKit) albo proceduralna „szklana” głowa.
import { Suspense, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Emocja, PlecAsystenta, StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla } from "@nexus-ziko/ui";
import { fragmentShader, uniformyGlowy, vertexShader } from "./shader";
import { GltfFace } from "./GltfFace";
import { AwatarArkit } from "./AwatarArkit";
import type { GeometriaGlowy, SygnalyTwarzy } from "./sygnaly";

export interface WlasciwosciTwarzy {
  /** stan rozmowy — steruje kolorem i siłą świecenia */
  stan: StanAsystenta;
  /** referencja do poziomu otwarcia ust 0..1 (z amplitudy mowy); czytana co klatkę, bez przerenderowań */
  poziomUstRef: { current: number };
  /** źródło modelu: głowa ARKit (TalkingHead), glTF z kluczami kształtu albo proceduralna */
  zrodlo?: "procedural" | "gltf" | "arkit";
  /** adres modelu dla wybranego źródła (arkit: głowa ARKit, gltf: model z kluczami kształtu) */
  modelUrl?: string;
  /** model glTF używany, gdy głowa ARKit się nie wczyta */
  zapasowyModelUrl?: string;
  plec?: PlecAsystenta;
  /** ostatni nastrój rozmowy (mimika, gesty, kolor oczu) z czasem odbioru */
  emocja?: (Emocja & { ts: number }) | null;
  /** sygnały rozmowy czytane co klatkę (harmonogram ust, bramka mowy, głos użytkownika) */
  sygnaly?: SygnalyTwarzy | null;
  /** wywoływane, gdy głowa ARKit nie wczytała się i twarz przeszła na model glTF */
  naZapas?: () => void;
  /** geometria głowy zmierzona na modelu ARKit (kadr kamery) */
  naGeometrie?: (g: GeometriaGlowy) => void;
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

    if (grupa.current) {
      const amp = stan === "mowa" ? 0.12 : stan === "nasluch" ? 0.08 : 0.04;
      grupa.current.rotation.y = Math.sin(czas * 0.5) * amp;
      grupa.current.rotation.x = Math.sin(czas * 0.33) * amp * 0.5;
    }
    if (szczeka.current) {
      const cel = 0.06 + poziomUstRef.current * 0.5;
      szczeka.current.scale.y = THREE.MathUtils.lerp(szczeka.current.scale.y, cel, Math.min(1, delta * 18));
    }
    const puls = 0.6 + 0.4 * Math.sin(czas * s.puls * 2.0);
    if (lewe.current) lewe.current.color = docelowy.clone().multiplyScalar(1 + puls);
    if (prawe.current) prawe.current.color = docelowy.clone().multiplyScalar(1 + puls);
  });

  return (
    <group ref={grupa}>
      <mesh material={material} scale={[1, 1.25, 1.05]}>
        <icosahedronGeometry args={[1, 6]} />
      </mesh>
      <mesh position={[-0.33, 0.12, 0.92]}>
        <sphereGeometry args={[0.1, 24, 24]} />
        <meshBasicMaterial ref={lewe} toneMapped={false} />
      </mesh>
      <mesh position={[0.33, 0.12, 0.92]}>
        <sphereGeometry args={[0.1, 24, 24]} />
        <meshBasicMaterial ref={prawe} toneMapped={false} />
      </mesh>
      <mesh ref={szczeka} position={[0, -0.45, 0.92]} scale={[1, 0.06, 1]}>
        <boxGeometry args={[0.42, 0.5, 0.06]} />
        <meshBasicMaterial color={kolorStanu(stan)} toneMapped={false} transparent opacity={0.85} />
      </mesh>
      <points geometry={wezly}>
        <pointsMaterial color={kolorStanu(stan)} size={0.03} transparent opacity={0.7} toneMapped={false} />
      </points>
    </group>
  );
}

function TwarzGltf(props: WlasciwosciTwarzy & { url: string }): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <GltfFace
        url={props.url}
        stan={props.stan}
        poziomUstRef={props.poziomUstRef}
        emocja={props.emocja ?? null}
        sygnaly={props.sygnaly ?? null}
      />
    </Suspense>
  );
}

export function NexusFace(props: WlasciwosciTwarzy): React.JSX.Element {
  // głowa ARKit; przy błędzie wczytania (sieć, WebGL, model) — powrót do modelu glTF
  const [bladArkit, setBladArkit] = useState(false);
  if (props.zrodlo === "arkit" && props.modelUrl && props.sygnaly && !bladArkit) {
    return (
      <AwatarArkit
        url={props.modelUrl}
        plec={props.plec ?? "k"}
        stan={props.stan}
        emocja={props.emocja ?? null}
        sygnaly={props.sygnaly}
        {...(props.naGeometrie ? { naGeometrie: props.naGeometrie } : {})}
        naBlad={(blad) => {
          console.warn("Nexus Ziko: głowa ARKit niedostępna, twarz glTF", blad);
          setBladArkit(true);
          props.naZapas?.();
        }}
      />
    );
  }
  const gltfUrl = props.zrodlo === "gltf" ? props.modelUrl : props.zapasowyModelUrl;
  if (gltfUrl) return <TwarzGltf {...props} url={gltfUrl} />;
  return <TwarzProceduralna {...props} />;
}
