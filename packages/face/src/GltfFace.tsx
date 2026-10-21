// @nexus-ziko/face — twarz z modelu glTF (męska głowa z sf3d + klucze kształtu z Blendera): „szklana" skóra
// (MeshPhysicalMaterial z transmisją), siatka neuronowa jako nakładka wireframe, świecące oczy sterowane stanem,
// usta (jawOpen) z amplitudy mowy, bezczynny ruch głowy. Spójne z sygnaturą świetlną stanów z @nexus-ziko/ui.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla, kolory } from "@nexus-ziko/ui";

export interface WlasciwosciGltfFace {
  url: string;
  stan: StanAsystenta;
  poziomUstRef: { current: number };
}

export function GltfFace({ url, stan, poziomUstRef }: WlasciwosciGltfFace): JSX.Element {
  const { scene } = useGLTF(url);
  const grupa = useRef<THREE.Group>(null);
  const siatka = useRef<THREE.Mesh | null>(null);
  const wire = useRef<THREE.Mesh | null>(null);
  const oczy = useRef<THREE.Mesh[]>([]);

  const klon = useMemo(() => scene.clone(true), [scene]);

  // materiały: szkło + nakładka siatki + wyśrodkowanie i skala do wysokości ~2.5 j.
  useEffect(() => {
    const box = new THREE.Box3().setFromObject(klon);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);
    const skala = 2.5 / size.y;
    klon.position.sub(center).multiplyScalar(skala);
    klon.scale.setScalar(skala);

    klon.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = o as THREE.Mesh;
      const stary = mesh.material as THREE.MeshStandardMaterial;
      const mapa = Array.isArray(stary) ? null : stary.map;
      mesh.material = new THREE.MeshPhysicalMaterial({
        map: mapa ?? null,
        color: new THREE.Color(kolory.stal).lerp(new THREE.Color("#8fd9e8"), 0.35),
        roughness: 0.18,
        metalness: 0.05,
        transmission: 0.55,
        thickness: 0.8,
        ior: 1.4,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
        emissive: new THREE.Color(kolory.cyjan),
        emissiveIntensity: 0.08,
        transparent: true,
        opacity: 0.96,
      });
      mesh.morphTargetInfluences = mesh.morphTargetInfluences ?? [];
      siatka.current = mesh;
      // nakładka: siatka neuronowa (ten sam kształt, wireframe, addytywnie)
      const w = new THREE.Mesh(
        mesh.geometry,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(kolory.lod),
          wireframe: true,
          transparent: true,
          opacity: 0.12,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      w.morphTargetInfluences = mesh.morphTargetInfluences;
      w.morphTargetDictionary = mesh.morphTargetDictionary;
      w.scale.setScalar(1.004);
      mesh.add(w);
      wire.current = w;
    });
  }, [klon]);

  useFrame((state, delta) => {
    const czas = state.clock.elapsedTime;
    const s = stanySwiatla[stan];
    const kolor = new THREE.Color(s.kolor);
    if (grupa.current) {
      const amp = stan === "mowa" ? 0.1 : stan === "nasluch" ? 0.07 : 0.035;
      grupa.current.rotation.y = Math.sin(czas * 0.45) * amp;
      grupa.current.rotation.x = Math.sin(czas * 0.3) * amp * 0.5;
    }
    const m = siatka.current;
    if (m) {
      const mat = m.material as THREE.MeshPhysicalMaterial;
      mat.emissive.lerp(kolor, 0.1);
      mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, 0.05 + 0.25 * s.intensywnosc, 0.1);
      const dict = m.morphTargetDictionary;
      const inf = m.morphTargetInfluences;
      if (dict && inf) {
        const jaw = dict.jawOpen;
        if (jaw !== undefined) {
          inf[jaw] = THREE.MathUtils.lerp(inf[jaw] ?? 0, Math.min(1, poziomUstRef.current * 1.6), Math.min(1, delta * 18));
        }
        const brow = dict.browUp;
        if (brow !== undefined) inf[brow] = stan === "myslenie" ? 0.6 + 0.3 * Math.sin(czas * 2) : 0.1;
        const smile = dict.mouthSmile;
        if (smile !== undefined) inf[smile] = stan === "bezczynny" ? 0.25 : 0.1;
      }
    }
    if (wire.current) {
      const wm = wire.current.material as THREE.MeshBasicMaterial;
      wm.color.lerp(kolor, 0.1);
      wm.opacity = 0.08 + 0.1 * s.intensywnosc * (0.6 + 0.4 * Math.sin(czas * s.puls * 2));
    }
    for (const o of oczy.current) {
      const em = o.material as THREE.MeshBasicMaterial;
      em.color.copy(kolor).multiplyScalar(1.2 + 0.6 * Math.sin(czas * s.puls * 2));
    }
  });

  return (
    <group ref={grupa}>
      <primitive object={klon} />
    </group>
  );
}

useGLTF.preload;
