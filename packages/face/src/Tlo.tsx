import type * as React from "react";
// @nexus-ziko/face — tło sceny: gradient z poświatą stanu, pole cząstek bokeh z głębią, płaszczyzny obwodów
// biegnących ku głowie i luźna sieć połączeń. Wszystko addytywne, sterowane kolorem stanu i ciepłym akcentem.
import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla } from "@nexus-ziko/ui";
import { AKCENT } from "./paleta";
import { czastkiFragment, czastkiVertex, obwodyFragment, obwodyVertex, tloFragment, tloVertex } from "./skora";

export interface WlasciwosciTla {
  stan: StanAsystenta;
}

function losowy(ziarno: number): () => number {
  // generator deterministyczny (ten sam układ cząstek przy każdym wejściu)
  let s = ziarno;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function Tlo({ stan }: WlasciwosciTla): React.JSX.Element {
  const uKolor = useMemo(() => new THREE.Color(stanySwiatla[stan].kolor), [stan]);
  const akcent = useMemo(() => new THREE.Color(AKCENT), []);

  const tloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: tloVertex,
        fragmentShader: tloFragment,
        depthWrite: false,
        uniforms: {
          uKolor: { value: new THREE.Color(stanySwiatla.bezczynny.kolor) },
          uAkcent: { value: akcent },
          uIntensywnosc: { value: 0.3 },
        },
      }),
    [akcent],
  );

  const czastki = useMemo(() => {
    const r = losowy(7);
    const n = 1400;
    const poz = new Float32Array(n * 3);
    const rozm = new Float32Array(n);
    const faza = new Float32Array(n);
    const akc = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      poz[i * 3] = (r() - 0.5) * 22;
      poz[i * 3 + 1] = (r() - 0.5) * 12;
      poz[i * 3 + 2] = -2 - r() * 14;
      rozm[i] = 0.08 + r() * 0.5;
      faza[i] = r();
      akc[i] = r() < 0.22 ? 1 : 0;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(poz, 3));
    g.setAttribute("aRozmiar", new THREE.BufferAttribute(rozm, 1));
    g.setAttribute("aFaza", new THREE.BufferAttribute(faza, 1));
    g.setAttribute("aAkcent", new THREE.BufferAttribute(akc, 1));
    return g;
  }, []);

  const czastkiMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: czastkiVertex,
        fragmentShader: czastkiFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uCzas: { value: 0 }, uKolor: { value: uKolor.clone() }, uAkcent: { value: akcent } },
      }),
    [akcent, uKolor],
  );

  // luźna sieć: segmenty między bliskimi cząstkami z przedniej warstwy
  const siec = useMemo(() => {
    const r = losowy(11);
    const punkty: THREE.Vector3[] = [];
    for (let i = 0; i < 160; i += 1) {
      punkty.push(new THREE.Vector3((r() - 0.5) * 16, (r() - 0.5) * 9, -2.5 - r() * 6));
    }
    const wierzcholki: number[] = [];
    for (let i = 0; i < punkty.length; i += 1) {
      for (let j = i + 1; j < punkty.length; j += 1) {
        const d = punkty[i]!.distanceTo(punkty[j]!);
        if (d < 1.6 && r() < 0.55) wierzcholki.push(...punkty[i]!.toArray(), ...punkty[j]!.toArray());
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(wierzcholki, 3));
    return g;
  }, []);

  const siecMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: uKolor.clone(),
        transparent: true,
        opacity: 0.035,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [uKolor],
  );

  // druty wokół głowy: sieć 3D po bokach i z tyłu (nie przed twarzą) z bursztynowymi węzłami — jak we wzorcach
  const druty = useMemo(() => {
    const r = losowy(23);
    const punkty: THREE.Vector3[] = [];
    while (punkty.length < 260) {
      const p = new THREE.Vector3((r() - 0.5) * 5.2, (r() - 0.5) * 3.6 + 0.3, -0.2 - r() * 2.4);
      const bok = Math.abs(p.x) > 0.95 || p.z < -1.2;
      const d = Math.hypot(p.x, (p.y - 0.3) * 0.8, p.z - 0.2);
      if (bok && d > 1.15) punkty.push(p);
    }
    const linie: number[] = [];
    for (let i = 0; i < punkty.length; i += 1) {
      let polaczen = 0;
      for (let j = i + 1; j < punkty.length && polaczen < 3; j += 1) {
        if (punkty[i]!.distanceTo(punkty[j]!) < 0.75 && r() < 0.7) {
          linie.push(...punkty[i]!.toArray(), ...punkty[j]!.toArray());
          polaczen += 1;
        }
      }
    }
    const gl = new THREE.BufferGeometry();
    gl.setAttribute("position", new THREE.Float32BufferAttribute(linie, 3));
    const n = punkty.length;
    const poz = new Float32Array(n * 3);
    const rozm = new Float32Array(n);
    const faza = new Float32Array(n);
    const akc = new Float32Array(n);
    punkty.forEach((p, i) => {
      poz[i * 3] = p.x;
      poz[i * 3 + 1] = p.y;
      poz[i * 3 + 2] = p.z;
      rozm[i] = 0.05 + r() * 0.09;
      faza[i] = r();
      akc[i] = r() < 0.8 ? 1 : 0;
    });
    const gp = new THREE.BufferGeometry();
    gp.setAttribute("position", new THREE.BufferAttribute(poz, 3));
    gp.setAttribute("aRozmiar", new THREE.BufferAttribute(rozm, 1));
    gp.setAttribute("aFaza", new THREE.BufferAttribute(faza, 1));
    gp.setAttribute("aAkcent", new THREE.BufferAttribute(akc, 1));
    return { linie: gl, wezly: gp };
  }, []);

  const drutyMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: new THREE.Color(AKCENT),
        transparent: true,
        opacity: 0.045,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [],
  );

  const drutyWezlyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: czastkiVertex,
        fragmentShader: czastkiFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uCzas: { value: 0 }, uKolor: { value: uKolor.clone() }, uAkcent: { value: akcent } },
      }),
    [akcent, uKolor],
  );

  const obwodyL = useMemo(() => obwody(-1, akcent), [akcent]);
  const obwodyP = useMemo(() => obwody(1, akcent), [akcent]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const s = stanySwiatla[stan];
    czastkiMat.uniforms.uCzas!.value = t;
    drutyWezlyMat.uniforms.uCzas!.value = t * 1.3;
    (drutyWezlyMat.uniforms.uKolor!.value as THREE.Color).lerp(uKolor, 0.05);
    (czastkiMat.uniforms.uKolor!.value as THREE.Color).lerp(uKolor, 0.05);
    (tloMat.uniforms.uKolor!.value as THREE.Color).lerp(uKolor, 0.05);
    tloMat.uniforms.uIntensywnosc!.value = THREE.MathUtils.lerp(tloMat.uniforms.uIntensywnosc!.value as number, s.intensywnosc, 0.05);
    siecMat.color.lerp(uKolor, 0.05);
    for (const m of [obwodyL, obwodyP]) {
      m.uniforms.uCzas!.value = t * (0.7 + 0.6 * s.intensywnosc);
      (m.uniforms.uKolor!.value as THREE.Color).lerp(uKolor, 0.05);
    }
  });

  return (
    <group>
      <mesh position={[0, 0, -18]} material={tloMat} renderOrder={-10}>
        <planeGeometry args={[70, 40]} />
      </mesh>
      <mesh position={[-6.2, 0.2, -5]} material={obwodyL}>
        <planeGeometry args={[9, 7]} />
      </mesh>
      <mesh position={[6.2, 0.2, -5]} material={obwodyP}>
        <planeGeometry args={[9, 7]} />
      </mesh>
      <lineSegments geometry={siec} material={siecMat} />
      <points geometry={czastki} material={czastkiMat} />
      <lineSegments geometry={druty.linie} material={drutyMat} />
      <points geometry={druty.wezly} material={drutyWezlyMat} />
    </group>
  );
}

function obwody(kierunek: -1 | 1, akcent: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: obwodyVertex,
    fragmentShader: obwodyFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uCzas: { value: 0 },
      uKolor: { value: new THREE.Color(stanySwiatla.bezczynny.kolor) },
      uAkcent: { value: akcent },
      uKierunek: { value: kierunek },
    },
  });
}
