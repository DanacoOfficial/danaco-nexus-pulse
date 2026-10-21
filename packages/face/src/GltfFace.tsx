// @nexus-ziko/face — twarz z modelu glTF (męska głowa hunyuan3d + klucze kształtu z Blendera): „szklana" skóra z siecią
// neuronową (shader własny z fresnelem, oświetleniem klucz/kontra i impulsami), węzły sieci na wierzchołkach, świecące
// oczy ze stanem, usta (jawOpen) z amplitudy mowy, bezczynny ruch głowy. Kolory z sygnatury stanów @nexus-ziko/ui.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla, kolory } from "@nexus-ziko/ui";
import { AKCENT, SWIATLO_KLUCZ, SWIATLO_KONTRA } from "./paleta";
import { skoraFragment, skoraVertex, wezlyFragment, wezlyVertex } from "./skora";

export interface WlasciwosciGltfFace {
  url: string;
  stan: StanAsystenta;
  poziomUstRef: { current: number };
}

const SZEROKOSC = 1.35;

export function GltfFace({ url, stan, poziomUstRef }: WlasciwosciGltfFace): JSX.Element {
  // dekoder Draco serwowany z własnego hosta (apps/web/public/draco), bez sieci zewnętrznej
  const { scene } = useGLTF(url, "/draco/");
  const grupa = useRef<THREE.Group>(null);
  const siatka = useRef<THREE.Mesh | null>(null);
  const oczy = useRef<THREE.Mesh[]>([]);
  const akcent = useMemo(() => new THREE.Color(AKCENT), []);

  const skora = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skoraVertex,
        fragmentShader: skoraFragment,
        uniforms: {
          uCzas: { value: 0 },
          uKolor: { value: new THREE.Color(stanySwiatla.bezczynny.kolor) },
          uAkcent: { value: akcent },
          uIntensywnosc: { value: 0.3 },
          uSkala: { value: 13.0 },
          uSwiatlo: { value: SWIATLO_KLUCZ.clone() },
          uKontra: { value: SWIATLO_KONTRA.clone() },
          uMapa: { value: null },
          uMaMape: { value: 0 },
        },
      }),
    [akcent],
  );

  const wezlyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: wezlyVertex,
        fragmentShader: wezlyFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uCzas: { value: 0 },
          uRozmiar: { value: 0.012 },
          uKolor: { value: new THREE.Color(stanySwiatla.bezczynny.kolor) },
          uAkcent: { value: akcent },
        },
      }),
    [akcent],
  );

  // model: klon sceny, wyśrodkowanie, obrót do kamery (hunyuan3d/sf3d patrzą w -Z), skala do wysokości WYSOKOSC;
  // główna siatka dostaje materiał skóry, a jej wierzchołki (co n-ty) stają się węzłami sieci
  const { klon, mesh, wezly } = useMemo(() => {
    const klon = scene.clone(true);
    const box = new THREE.Box3().setFromObject(klon);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);
    // skala z szerokości głowy (stała między modelami; wysokość zależy od tego, ile szyi i ramion ma siatka)
    const skala = SZEROKOSC / size.x;
    // hunyuan3d eksportuje głowę zwróconą ku +Z (do kamery) — bez obrotu; wyśrodkowanie i lekkie podniesienie
    // głowa niżej w kadrze: korpus i ramiona schodzą pod dolną krawędź ekranu
    // środek kadru = ok. 0,2 j. nad środkiem obwiedni (oczy w górnej trzeciej; korpus pod ekranem)
    klon.position.set(-center.x * skala, -center.y * skala + 0.05, -center.z * skala);
    klon.scale.setScalar(skala);
    const liczba = (o: THREE.Mesh): number => (o.geometry.attributes.position as THREE.BufferAttribute | undefined)?.count ?? 0;
    const siatki: THREE.Mesh[] = [];
    klon.traverse((o) => {
      if (o instanceof THREE.Mesh) siatki.push(o);
    });
    siatki.sort((a, b) => liczba(b) - liczba(a));
    const m = siatki[0];
    if (!m) return { klon, mesh: null, wezly: null };
    // portret rzutowany na twarz (tekstura z glTF) trafia do shadera skóry
    const stary = m.material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[];
    const mapa = Array.isArray(stary) ? (stary[0]?.map ?? null) : (stary.map ?? null);
    if (mapa) {
      mapa.colorSpace = THREE.SRGBColorSpace;
      mapa.wrapS = THREE.ClampToEdgeWrapping;
      mapa.wrapT = THREE.ClampToEdgeWrapping;
      skora.uniforms.uMapa!.value = mapa;
      skora.uniforms.uMaMape!.value = 1;
    }
    m.material = skora;
    m.morphTargetInfluences = m.morphTargetInfluences ?? [];
    // węzły: podzbiór wierzchołków (do ~1100), z fazą i udziałem akcentu
    const poz = m.geometry.attributes.position as THREE.BufferAttribute;
    const krok = Math.max(1, Math.floor(poz.count / 420));
    const n = Math.floor(poz.count / krok);
    const wp = new Float32Array(n * 3);
    const faza = new Float32Array(n);
    const akc = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      const j = i * krok;
      wp[i * 3] = poz.getX(j);
      wp[i * 3 + 1] = poz.getY(j);
      wp[i * 3 + 2] = poz.getZ(j);
      faza[i] = (j * 0.618033) % 1;
      akc[i] = (j * 7919) % 100 < 14 ? 1 : 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(wp, 3));
    g.setAttribute("aFaza", new THREE.BufferAttribute(faza, 1));
    g.setAttribute("aAkcent", new THREE.BufferAttribute(akc, 1));
    const wezly = new THREE.Points(g, wezlyMat);
    m.add(wezly);
    return { klon, mesh: m, wezly };
  }, [scene, skora, wezlyMat]);

  useEffect(() => {
    siatka.current = mesh;
    // oczy: punkty światła w pozycji oczu z obrysu po transformacji; kolor podąża za stanem, bloom daje poświatę
    klon.updateMatrixWorld(true);
    const obrys = new THREE.Box3().setFromObject(klon);
    const rozmiar = new THREE.Vector3();
    obrys.getSize(rozmiar);
    const srodekX = (obrys.min.x + obrys.max.x) / 2;
    const oczyY = obrys.min.y + rozmiar.y * 0.635;
    const oczyZ = obrys.max.z - rozmiar.z * 0.12;
    // oczy pochodzą z portretu (prawdziwe tęczówki); tu tylko ledwie widoczny błysk sterowany stanem — bez „kropek"
    const geom = new THREE.SphereGeometry(0.004, 12, 12);
    oczy.current = [-1, 1].map((strona) => {
      const oko = new THREE.Mesh(
        geom,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(kolory.lod),
          toneMapped: false,
          transparent: true,
          opacity: 0.5,
          depthTest: false,
          depthWrite: false,
        }),
      );
      oko.renderOrder = 10;
      oko.position.set(srodekX + strona * rozmiar.x * 0.082, oczyY, oczyZ);
      return oko;
    });
    const g = grupa.current;
    if (g) for (const oko of oczy.current) g.add(oko);
    return () => {
      if (g) for (const oko of oczy.current) g.remove(oko);
      oczy.current = [];
    };
  }, [klon, mesh]);

  useFrame((state, delta) => {
    const czas = state.clock.elapsedTime;
    const s = stanySwiatla[stan];
    const kolor = new THREE.Color(s.kolor);
    if (grupa.current) {
      const amp = stan === "mowa" ? 0.09 : stan === "nasluch" ? 0.06 : 0.03;
      grupa.current.rotation.y = Math.sin(czas * 0.45) * amp + state.pointer.x * 0.12;
      grupa.current.rotation.x = Math.sin(czas * 0.3) * amp * 0.5 - state.pointer.y * 0.06;
    }
    skora.uniforms.uCzas!.value = czas;
    (skora.uniforms.uKolor!.value as THREE.Color).lerp(kolor, 0.08);
    skora.uniforms.uIntensywnosc!.value = THREE.MathUtils.lerp(skora.uniforms.uIntensywnosc!.value as number, s.intensywnosc, 0.08);
    wezlyMat.uniforms.uCzas!.value = czas * (0.8 + 0.5 * s.intensywnosc);
    (wezlyMat.uniforms.uKolor!.value as THREE.Color).lerp(kolor, 0.08);
    const m = siatka.current;
    if (m) {
      const dict = m.morphTargetDictionary;
      const inf = m.morphTargetInfluences;
      if (dict && inf) {
        const jaw = dict.jawOpen;
        if (jaw !== undefined) {
          inf[jaw] = THREE.MathUtils.lerp(inf[jaw] ?? 0, Math.min(1, poziomUstRef.current * 1.6), Math.min(1, delta * 18));
        }
        // tekstura portretu jest nieruchoma: w bezczynności geometria ust i brwi zostaje na namalowanych rysach
        // (ruch dawał „podwójne wargi"); mimika tylko podczas myślenia i mowy, delikatna
        const brow = dict.browUp;
        if (brow !== undefined) inf[brow] = stan === "myslenie" ? 0.12 + 0.08 * Math.sin(czas * 2) : 0;
        const smile = dict.mouthSmile;
        if (smile !== undefined) inf[smile] = stan === "mowa" ? 0.08 : 0;
        if (wezly) wezly.morphTargetInfluences = inf;
      }
    }
    // oczy: kolor stanu, puls jasności (bloom), mrugnięcie co ~4 s (spłaszczenie w osi Y)
    const mrug = Math.max(0, 1 - Math.abs(((czas % 4.2) - 3.9) / 0.12));
    const puls = 0.9 + 0.8 * s.intensywnosc * (0.7 + 0.3 * Math.sin(czas * s.puls * 2));
    for (const oko of oczy.current) {
      const om = oko.material as THREE.MeshBasicMaterial;
      om.color.copy(kolor).multiplyScalar(puls);
      oko.scale.y = 1 - 0.9 * mrug;
    }
  });

  return (
    <group ref={grupa}>
      <primitive object={klon} />
    </group>
  );
}
