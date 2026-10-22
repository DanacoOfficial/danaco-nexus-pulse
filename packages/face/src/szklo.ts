// @nexus-ziko/face — wygląd „szklanej AI” awatara ARKit: skóra PBR (MeshPhysicalMaterial: połysk, sheen, clearcoat,
// iryzacja) z siecią neuronową jako EMISJĄ tylko na skroniach, czole, szyi i krawędziach (fresnel) — środek twarzy
// zostaje czysty i realistyczny. Popiersie rozpada się u dołu w świecące cząstki (zamiast uciętego tułowia), a przy
// wejściu „materializuje się” z szumu. Tęczówki świecą kolorem nastroju emisją materiału oka.
// Wszystkie współrzędne masek są w przestrzeni modelu w pozie spoczynkowej (metry, model MPFB/ARKit: oczy ~1,65 m).
import * as THREE from "three";

export interface UniformySzkla {
  uCzas: { value: number };
  uKolor: { value: THREE.Color };
  uAkcent: { value: THREE.Color };
  uIntensywnosc: { value: number };
  uOczyKolor: { value: THREE.Color };
  uOczySila: { value: number };
  /** 0 → 1: materializacja przy wejściu */
  uWejscie: { value: number };
  /** wysokość (y modelu) oczu — maski liczone względem oczu, więc pasują do głów o różnym wzroście */
  uOczyY: { value: number };
}

export function utworzUniformy(kolor: THREE.ColorRepresentation, akcent: THREE.ColorRepresentation, oczyY: number): UniformySzkla {
  return {
    uCzas: { value: 0 },
    uKolor: { value: new THREE.Color(kolor) },
    uAkcent: { value: new THREE.Color(akcent) },
    uIntensywnosc: { value: 0.3 },
    uOczyKolor: { value: new THREE.Color(kolor) },
    uOczySila: { value: 0.4 },
    uWejscie: { value: 0 },
    uOczyY: { value: oczyY },
  };
}

const SZUM = /* glsl */ `
  uniform float uCzas;
  uniform vec3 uKolor;
  uniform vec3 uAkcent;
  uniform float uIntensywnosc;
  uniform vec3 uOczyKolor;
  uniform float uOczySila;
  uniform float uWejscie;
  uniform float uOczyY;
  varying vec3 vBind;
  float hashZ(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  vec3 hash3Z(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
    return fract(sin(p) * 43758.5453123);
  }
  // komórki Woronoja: x = odległość do najbliższego węzła, y = do drugiego (granica = y - x), z = id komórki
  vec3 woronojZ(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    float d1 = 8.0, d2 = 8.0, id = 0.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(float(x), float(y), float(z));
      vec3 o = hash3Z(i + g);
      vec3 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = o.x; } else if (d < d2) { d2 = d; }
    }
    return vec3(sqrt(d1), sqrt(d2), id);
  }
  // rozpad popiersia: pełne od szyi w górę, niżej coraz rzadsze cząstki; przy wejściu narasta z szumu
  float zanikPopiersia() { float z = smoothstep(uOczyY - 0.27, uOczyY - 0.14, vBind.y); return z * z; }
  float ziarnoPopiersia() { return hashZ(floor(vBind * 240.0)); }
  // ścieżki obwodu drukowanego: siatka komórek z poziomymi i pionowymi liniami, polami lutowniczymi i pierścieniami; impuls biegnie po liniach
  float obwod(vec2 uv, float skala, float t) {
    vec2 g = uv * skala;
    vec2 id = floor(g);
    vec2 f = fract(g);
    float h = hashZ(vec3(id, 1.0));
    float h2 = hashZ(vec3(id, 7.0));
    float poziom = step(abs(f.y - 0.5), 0.07) * step(h, 0.58);
    float pion = step(abs(f.x - 0.5), 0.07) * step(0.42, h);
    float r = length(f - 0.5);
    float pole = (1.0 - smoothstep(0.1, 0.15, r)) * step(0.8, h2);
    float pierscien = (smoothstep(0.15, 0.17, r) - smoothstep(0.19, 0.21, r)) * step(0.8, h2);
    float puls = pow(0.5 + 0.5 * sin(t * 1.7 + h * 40.0 + (id.x - id.y) * 0.8), 6.0);
    return max(poziom, pion) * (0.55 + 1.1 * puls) + pole * 1.5 + pierscien * 0.9;
  }
`;

function wstrzyknijWierzcholki(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec3 aBind;\nvarying vec3 vBind;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = aBind;");
}

function podepnijUniformy(shader: THREE.WebGLProgramParametersWithUniforms, u: UniformySzkla): void {
  Object.assign(shader.uniforms, u);
}

/** Odrzucenie fragmentów rozpadu (wspólne dla skóry, włosów, brwi): cząstki u dołu i materializacja przy wejściu. */
const ROZPAD = /* glsl */ `
  #include <clipping_planes_fragment>
  float zanikP = zanikPopiersia();
  float ziarnoP = ziarnoPopiersia();
  float wejscieP = smoothstep(0.0, 1.0, uWejscie * 1.6 - (1.0 - clamp((vBind.y - uOczyY + 0.35) / 0.55, 0.0, 1.0)) * 0.6);
  if (ziarnoP > zanikP * wejscieP) discard;
`;

/** Skóra: PBR + sieć neuronowa jako emisja poza środkiem twarzy, chłodny obrys fresnela, iskry na krawędzi rozpadu. */
export function materialSkory(stary: THREE.MeshStandardMaterial, u: UniformySzkla): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, stary);
  m.name = "nexus-skora-szklo";
  // skóra zawsze nieprzezroczysta (materiał „GameEngine” MPFB eksportuje się z trybem przezroczystości)
  m.transparent = false;
  m.opacity = 1;
  m.alphaTest = 0;
  m.depthWrite = true;
  m.alphaMap = null;
  // jednostronnie: przez „dziury” rozpadu popiersia nie może prześwitywać tylna ścianka tej samej powłoki
  m.side = THREE.FrontSide;
  m.roughness = 0.34;
  m.metalness = 0;
  m.sheen = 0.5;
  m.sheenColor = new THREE.Color("#a9dcff");
  m.sheenRoughness = 0.55;
  m.clearcoat = 0.3;
  m.clearcoatRoughness = 0.12;
  m.iridescence = 0.2;
  m.iridescenceIOR = 1.3;
  m.specularIntensity = 0.3;
  m.envMapIntensity = 0.85;
  m.onBeforeCompile = (shader) => {
    podepnijUniformy(shader, u);
    wstrzyknijWierzcholki(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SZUM}`)
      .replace("#include <clipping_planes_fragment>", ROZPAD)
      // lekki chłód „szkła” w kolorze skóry (bez zmiany odcienia ust i oczu)
      .replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), 0.35) * vec3(0.72, 0.86, 1.0);")
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
  {
    vec3 widok = normalize(vViewPosition);
    float ndv = clamp(dot(normalize(normal), widok), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 3.0);
    float dy = vBind.y - uOczyY;
    float ax = abs(vBind.x);
    // maski: skronie, czoło przy linii włosów, szyja, tył głowy i za uszami; środek twarzy czysty
    float skronie = smoothstep(0.056, 0.07, ax) * smoothstep(-0.03, 0.0, dy) * (1.0 - smoothstep(0.08, 0.11, dy));
    float czolo = smoothstep(0.085, 0.11, dy);
    float szyja = 1.0 - smoothstep(-0.2, -0.15, dy);
    float tyl = 1.0 - smoothstep(0.0, 0.05, vBind.z);
    float maska = max(max(skronie, czolo), max(szyja, tyl));
    // tylko ku krawędziom sylwetki: od frontu skóra czysta, sieć prześwituje tam, gdzie powierzchnia ucieka od widza
    maska = max(maska * smoothstep(0.12, 0.7, 1.0 - ndv), 0.18);
    vec3 swiatlo = vec3(0.0);
    // obwody drukowane pod szklaną skórą na całej głowie i szyi, mniej gęste na ustach i powiekach
    {
      float bok = smoothstep(0.045, 0.09, ax);
      vec2 uvO = mix(vBind.xy, vBind.zy, bok);
      float lustro = 1.0 - smoothstep(0.0, 0.05, abs(vBind.y - uOczyY + 0.06)) * 0.0;
      float usta = smoothstep(-0.075, -0.045, dy) * (1.0 - smoothstep(-0.015, 0.01, dy)) * (1.0 - bok);
      float obw = obwod(uvO + vec2(0.0, uCzas * 0.004), 62.0, uCzas) + 0.6 * obwod(uvO * 1.7 + 3.1, 62.0, uCzas + 2.0);
      obw = min(obw, 1.6) * (0.22 + 0.6 * smoothstep(0.1, 0.55, 1.0 - ndv + 0.25)) * (1.0 - 0.85 * usta) * lustro;
      vec3 kolorObw = mix(mix(uKolor, vec3(0.7, 0.95, 1.0), 0.3), uAkcent, smoothstep(-0.2, 0.7, normal.x) * 0.85);
      swiatlo += kolorObw * obw * (0.42 + 0.7 * uIntensywnosc);
    }
    if (maska > 0.01) {
      vec3 w1 = woronojZ(vBind * 90.0);
      vec3 w2 = woronojZ(vBind * 190.0 + 17.0);
      float gr1 = 1.0 - smoothstep(0.0, 0.035, w1.y - w1.x);
      float gr2 = 1.0 - smoothstep(0.0, 0.04, w2.y - w2.x);
      float wezel = 1.0 - smoothstep(0.0, 0.07, w1.x);
      // impulsy płynące po sieci w górę głowy
      float puls = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uCzas * 1.8 + w1.z * 37.0 - vBind.y * 60.0), 4.0);
      float siec = (gr1 * 0.8 + gr2 * 0.2 + wezel * 0.7) * puls * maska;
      // chłodna sieć po stronie klucza, bursztyn po stronie ciepłej kontry (prawa strona kadru)
      vec3 kolorSieci = mix(mix(uKolor, vec3(0.85, 0.97, 1.0), 0.25), uAkcent, smoothstep(0.1, 0.7, normal.x) * 0.8);
      swiatlo += kolorSieci * siec * (1.0 + 1.1 * uIntensywnosc);
    }
    // szklany obrys: chłodna poświata na sylwetce
    swiatlo += mix(uKolor, vec3(0.8, 0.95, 1.0), 0.4) * fres * (1.1 + 0.6 * uIntensywnosc);
    // iskry na krawędzi rozpadu popiersia
    float brzeg = (1.0 - smoothstep(0.0, 0.18, zanikP - ziarnoP)) * (1.0 - step(0.999, zanikP));
    swiatlo += mix(uKolor, uAkcent, ziarnoP) * brzeg * 1.4;
    totalEmissiveRadiance += swiatlo;
  }`,
      );
  };
  m.customProgramCacheKey = () => "nexus-skora-szklo";
  return m;
}

/** Włosy, brwi, rzęsy: ten sam rozpad i materializacja, lekki chłodny połysk. */
export function materialDodatku(stary: THREE.MeshStandardMaterial, u: UniformySzkla, wlosy: boolean): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, stary);
  m.name = wlosy ? "nexus-wlosy" : "nexus-dodatek";
  if (wlosy) {
    m.roughness = 0.55;
    m.sheen = 0.7;
    m.sheenColor = new THREE.Color("#8fd0ff");
    m.sheenRoughness = 0.4;
    m.color.multiplyScalar(0.85);
  }
  m.onBeforeCompile = (shader) => {
    podepnijUniformy(shader, u);
    wstrzyknijWierzcholki(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SZUM}`)
      .replace("#include <clipping_planes_fragment>", ROZPAD)
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
  {
    float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
    totalEmissiveRadiance += mix(uKolor, uAkcent, smoothstep(0.1, 0.7, normal.x)) * fres * ${wlosy ? "0.55" : "0.0"};
  }`,
      );
  };
  m.customProgramCacheKey = () => (wlosy ? "nexus-wlosy" : "nexus-dodatek");
  return m;
}

/** Środki tęczówek w UV tekstury oka MakeHuman (dwa oczy na jednej teksturze) i promień tęczówki. */
const TECZOWKI = { a: [0.705, 0.298], b: [0.289, 0.71], r: 0.112 } as const;

/** Oczy: tęczówka przyciemniona w stronę koloru nastroju i świecąca emisją (bez krążków na skórze). */
export function materialOka(stary: THREE.MeshStandardMaterial, u: UniformySzkla): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, stary);
  m.name = "nexus-oko";
  m.roughness = 0.12;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.03;
  const teczowka = /* glsl */ `
    float dA = distance(vMapUv, vec2(${TECZOWKI.a[0]}, ${TECZOWKI.a[1]}));
    float dB = distance(vMapUv, vec2(${TECZOWKI.b[0]}, ${TECZOWKI.b[1]}));
    float dT = min(dA, dB);
    float teczowka = (1.0 - smoothstep(${TECZOWKI.r - 0.012}, ${TECZOWKI.r}, dT)) * smoothstep(0.03, 0.05, dT);
  `;
  m.onBeforeCompile = (shader) => {
    podepnijUniformy(shader, u);
    wstrzyknijWierzcholki(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SZUM}`)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>\n  {\n${teczowka}\n    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.4 + uOczyKolor * 0.3, teczowka * 0.8);\n  }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>\n  {\n${teczowka}\n    float prom = 0.75 + 0.25 * sin(uCzas * 2.6 + dT * 90.0);\n    vec3 zar = mix(uOczyKolor, vec3(1.0, 0.78, 0.45), 0.55);
    float aureola = 1.0 - smoothstep(${TECZOWKI.r}, ${TECZOWKI.r * 1.5}, dT);
    totalEmissiveRadiance += zar * (teczowka * 3.2 + aureola * 0.5) * (0.6 + uOczySila) * prom;\n  }`,
      );
  };
  m.customProgramCacheKey = () => "nexus-oko";
  return m;
}
