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
  // dekoder Draco serwowany z własnego hosta (apps/web/public/draco), bez sieci zewnętrznej
  const { scene } = useGLTF(url, "/draco/");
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
    // model sf3d patrzy w -Z: obrót o 180° do kamery; głowa ~2.1 j. wysokości, lekko podniesiona nad pasek dolny
    const skala = 2.1 / size.y;
    klon.rotation.y = Math.PI;
    klon.position.set(center.x * skala, -center.y * skala + 0.2, center.z * skala);
    klon.scale.setScalar(skala);

    // najpierw lista siatek, potem zmiany — dodawanie dzieci w trakcie traverse zapętla przechodzenie drzewa
    const siatki: THREE.Mesh[] = [];
    klon.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.userData.nakladka) siatki.push(o);
    });
    for (const mesh of siatki) {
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
      w.userData.nakladka = true;
      w.morphTargetInfluences = mesh.morphTargetInfluences;
      w.morphTargetDictionary = mesh.morphTargetDictionary;
      w.scale.setScalar(1.004);
      mesh.add(w);
      wire.current = w;
    }

    // świecące oczy: dwa punkty światła w pozycji oczu wyznaczonej z obrysu po transformacji (bez geometrii oczu
    // w modelu sf3d); kolor podąża za stanem rozmowy
    klon.updateMatrixWorld(true);
    const obrys = new THREE.Box3().setFromObject(klon);
    const rozmiar = new THREE.Vector3();
    obrys.getSize(rozmiar);
    const srodekX = (obrys.min.x + obrys.max.x) / 2;
    const oczyY = obrys.min.y + rozmiar.y * 0.615;
    const oczyZ = obrys.max.z - rozmiar.z * 0.12;
    const geometriaOka = new THREE.SphereGeometry(0.026, 16, 16);
    oczy.current = [-1, 1].map((strona) => {
      // oczy świecą „spod szkła": rysowane bez testu głębi, po skórze (renderOrder), addytywnie
      const oko = new THREE.Mesh(
        geometriaOka,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(kolory.lod),
          transparent: true,
          opacity: 0.95,
          depthTest: false,
          depthWrite: false,
        }),
      );
      oko.renderOrder = 10;
      oko.position.set(srodekX + strona * rozmiar.x * 0.082, oczyY, oczyZ);
      const poswiata = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 16, 16),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(kolory.lod),
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthTest: false,
          depthWrite: false,
        }),
      );
      poswiata.renderOrder = 9;
      oko.add(poswiata);
      return oko;
    });
    const g = grupa.current;
    if (g) for (const oko of oczy.current) g.add(oko);
    return () => {
      if (g) for (const oko of oczy.current) g.remove(oko);
      oczy.current = [];
    };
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
    // oczy: kolor stanu, puls jasności, mrugnięcie co ~4 s (spłaszczenie w osi Y)
    const mrug = Math.max(0, 1 - Math.abs(((czas % 4.2) - 3.9) / 0.12));
    for (const oko of oczy.current) {
      const om = oko.material as THREE.MeshBasicMaterial;
      om.color.lerp(kolor, 0.1);
      const pos = oko.children[0] as THREE.Mesh | undefined;
      if (pos) {
        (pos.material as THREE.MeshBasicMaterial).color.copy(om.color);
        (pos.material as THREE.MeshBasicMaterial).opacity = 0.1 + 0.2 * s.intensywnosc * (0.7 + 0.3 * Math.sin(czas * s.puls * 2));
      }
      oko.scale.y = 1 - 0.9 * mrug;
    }
  });

  return (
    <group ref={grupa}>
      <primitive object={klon} />
    </group>
  );
}
