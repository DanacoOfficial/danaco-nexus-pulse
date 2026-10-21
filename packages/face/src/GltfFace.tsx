import type * as React from "react";
// @nexus-ziko/face — twarz z modelu glTF (głowa hunyuan3d z portretem jako teksturą i kluczami kształtu): „szklana"
// skóra z siecią neuronową, oczy z portretu z powiekami (mruganie) i poświatą tęczówek w kolorze nastroju, mimika
// (brwi, uśmiech, żuchwa), gesty głowy, oddech i mikro-ruchy — twarz żyje, nie tylko mówi. Metadane oczu z pliku
// `<model>.json` obok modelu (UV źrenic i nosa z portretu).
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { Emocja, StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla } from "@nexus-ziko/ui";
import { AKCENT, SWIATLO_KLUCZ, SWIATLO_KONTRA } from "./paleta";
import { skoraFragment, skoraVertex, wezlyFragment, wezlyVertex } from "./skora";
import { celeMimiki, gestyDlaNastroju, gestyDlaStanu, mikroRuch, Mruganie, obrotGestu, type Gest } from "./ekspresja";

export interface WlasciwosciGltfFace {
  url: string;
  stan: StanAsystenta;
  poziomUstRef: { current: number };
  /** ostatni nastrój z serwera (z czasem odbioru w ms) */
  emocja?: (Emocja & { ts: number }) | null;
}

interface MetadaneModelu {
  oczy_uv?: [[number, number], [number, number]];
  nos_uv?: [number, number];
}

const SZEROKOSC = 1.35;

export function GltfFace({ url, stan, poziomUstRef, emocja = null }: WlasciwosciGltfFace): React.JSX.Element {
  // dekoder Draco serwowany z własnego hosta (apps/web/public/draco), bez sieci zewnętrznej
  const { scene } = useGLTF(url, "/draco/");
  const grupa = useRef<THREE.Group>(null);
  const siatka = useRef<THREE.Mesh | null>(null);
  const gesty = useRef<Gest[]>([]);
  const mruganie = useRef(new Mruganie());
  const poprzedniStan = useRef<StanAsystenta>(stan);
  const poprzedniaEmocja = useRef<number>(0);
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
          uOkoL: { value: new THREE.Vector2(0, 0) },
          uOkoP: { value: new THREE.Vector2(0, 0) },
          uOkoR: { value: 0 },
          uMrug: { value: 0 },
          uOczyKolor: { value: new THREE.Color(stanySwiatla.bezczynny.kolor) },
          uOczySila: { value: 0.3 },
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

  // model: klon sceny, wyśrodkowanie, skala z szerokości głowy; główna siatka dostaje materiał skóry,
  // a jej wierzchołki (co n-ty) stają się węzłami sieci
  const { klon, mesh, wezly } = useMemo(() => {
    const klon = scene.clone(true);
    const box = new THREE.Box3().setFromObject(klon);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);
    const skala = SZEROKOSC / size.x;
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

  // metadane oczu (UV) obok modelu — bez nich brak powiek i poświaty tęczówek (twarz nadal działa)
  useEffect(() => {
    siatka.current = mesh;
    let aktywne = true;
    const adres = url.replace(/\.glb$/i, ".json");
    void fetch(adres)
      .then((o) => (o.ok ? (o.json() as Promise<MetadaneModelu>) : null))
      .then((d) => {
        if (!aktywne || !d?.oczy_uv) return;
        const [l, p] = d.oczy_uv;
        (skora.uniforms.uOkoL!.value as THREE.Vector2).set(l[0], l[1]);
        (skora.uniforms.uOkoP!.value as THREE.Vector2).set(p[0], p[1]);
        const rozstaw = Math.hypot(p[0] - l[0], p[1] - l[1]);
        skora.uniforms.uOkoR!.value = rozstaw * 0.2;
      })
      .catch(() => undefined);
    return () => {
      aktywne = false;
    };
  }, [url, mesh, skora]);

  useFrame((state, delta) => {
    const czas = state.clock.elapsedTime;
    const s = stanySwiatla[stan];
    const kolorStanu = new THREE.Color(s.kolor);

    // zdarzenia → gesty
    if (poprzedniStan.current !== stan) {
      poprzedniStan.current = stan;
      gesty.current.push(...gestyDlaStanu(stan, czas));
    }
    if (emocja && emocja.ts !== poprzedniaEmocja.current) {
      poprzedniaEmocja.current = emocja.ts;
      gesty.current.push(...gestyDlaNastroju(emocja, czas));
    }
    gesty.current = gesty.current.filter((g) => czas <= g.start + g.czas);

    const wiek = emocja ? (Date.now() - emocja.ts) / 1000 : 999;
    const cele = celeMimiki(stan, emocja, wiek);

    // głowa: poza nastroju + gesty + mikro-ruchy + kursor + oddech
    if (grupa.current) {
      let rx = cele.glowa[0];
      let ry = cele.glowa[1];
      let rz = cele.glowa[2];
      for (const g of gesty.current) {
        const [x, y, z] = obrotGestu(g, czas);
        rx += x;
        ry += y;
        rz += z;
      }
      const [mx, my, mz] = mikroRuch(czas, stan === "mowa" ? 0.045 : stan === "nasluch" ? 0.03 : 0.022);
      const cel = new THREE.Euler(rx + mx - state.pointer.y * 0.05, ry + my + state.pointer.x * 0.1, rz + mz);
      const t = Math.min(1, delta * 6);
      grupa.current.rotation.x = THREE.MathUtils.lerp(grupa.current.rotation.x, cel.x, t);
      grupa.current.rotation.y = THREE.MathUtils.lerp(grupa.current.rotation.y, cel.y, t);
      grupa.current.rotation.z = THREE.MathUtils.lerp(grupa.current.rotation.z, cel.z, t);
      const oddech = 1 + 0.004 * Math.sin(czas * 1.15);
      grupa.current.scale.set(1, oddech, 1);
      grupa.current.position.y = 0.006 * Math.sin(czas * 1.15);
    }

    // skóra, sieć i oczy: kolor stanu zmieszany z kolorem nastroju
    const kolorOczu = cele.oczyKolor ? new THREE.Color(cele.oczyKolor) : kolorStanu;
    const kolorSieci = cele.oczyKolor ? kolorStanu.clone().lerp(kolorOczu, 0.6) : kolorStanu;
    skora.uniforms.uCzas!.value = czas;
    (skora.uniforms.uKolor!.value as THREE.Color).lerp(kolorSieci, 0.08);
    skora.uniforms.uIntensywnosc!.value = THREE.MathUtils.lerp(skora.uniforms.uIntensywnosc!.value as number, s.intensywnosc, 0.08);
    (skora.uniforms.uOczyKolor!.value as THREE.Color).lerp(kolorOczu, 0.1);
    const pulsOczu = 1 + 0.25 * Math.sin(czas * cele.puls);
    skora.uniforms.uOczySila!.value = THREE.MathUtils.lerp(skora.uniforms.uOczySila!.value as number, cele.oczySila * pulsOczu, 0.15);
    skora.uniforms.uMrug!.value = mruganie.current.wartosc(czas, cele.mrugCo);
    wezlyMat.uniforms.uCzas!.value = czas * (0.8 + 0.5 * s.intensywnosc + 0.3 * (cele.puls - 1.2));
    (wezlyMat.uniforms.uKolor!.value as THREE.Color).lerp(kolorSieci, 0.08);

    // mimika z kluczy kształtu: żuchwa z amplitudy mowy + nastrój; brwi i uśmiech z celów (płynnie)
    const m = siatka.current;
    if (m) {
      const dict = m.morphTargetDictionary;
      const inf = m.morphTargetInfluences;
      if (dict && inf) {
        const t = Math.min(1, delta * 10);
        const jaw = dict.jawOpen;
        if (jaw !== undefined) {
          const mowa = stan === "mowa" ? Math.min(1, poziomUstRef.current * 1.6) : 0;
          inf[jaw] = THREE.MathUtils.lerp(inf[jaw] ?? 0, Math.max(mowa, cele.zuchwa), Math.min(1, delta * 18));
        }
        const brow = dict.browUp;
        if (brow !== undefined) inf[brow] = THREE.MathUtils.lerp(inf[brow] ?? 0, cele.brwi, t);
        const smile = dict.mouthSmile;
        if (smile !== undefined) inf[smile] = THREE.MathUtils.lerp(inf[smile] ?? 0, cele.usmiech, t);
        if (wezly) wezly.morphTargetInfluences = inf;
      }
    }
  });

  return (
    <group ref={grupa}>
      <primitive object={klon} />
    </group>
  );
}
