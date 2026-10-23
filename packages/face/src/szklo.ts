// @nexus-ziko/face — wygląd „kinowego robota AI” awatara ARKit (wzorzec: android ze szklaną czaszką).
// Twarz to „maska”: chłodne, odbarwione szkło o fakturze skóry, oddzielone od reszty głowy szwem paneli wzdłuż
// owalu twarzy (czoło, przed uszami, linia żuchwy). Czaszka, skronie, szyja i bark to przezroczyste ciemne szkło,
// pod którym widać wnętrze z fałszywą paralaksą: drobne ścieżki obwodu (głębiej), magistrale z impulsami, pola
// lutownicze, przelotki i układy scalone (płycej), a na powierzchni rzadką sieć neuronową z węzłami. Obwody mają
// hierarchię i zgrupowania (skronie, czoło, potylica), środek twarzy zostaje czysty. Oczy jak soczewki: biało-gorący
// rdzeń, bursztynowy pierścień z przesłoną, chłodny obrys. Popiersie rozpada się u dołu w okrągłe świecące cząstki.
// Odbicia daje własne otoczenie studyjne (pasy światła: chłodny klucz, bursztynowa kontra) zamiast „pokoju”.
// Koszt: bez pętli Woronoja 3D; jedna mała pętla 3×3 (sieć neuronowa) tylko w strefach szkła.
// Współrzędne masek: przestrzeń modelu w pozie spoczynkowej (atrybut aBind, metry), liczone względem oczu.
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
  /** najniższy punkt siatki popiersia (y modelu) — rozpad kończy się przed krawędzią przycięcia (Ona ma krótkie popiersie) */
  uBustBottom: { value: number };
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
    uBustBottom: { value: 0 },
  };
}

/** Wspólne deklaracje i funkcje GLSL (hash bez sinusa — stabilny na mediump/telefonach). */
const SZUM = /* glsl */ `
  uniform float uCzas;
  uniform vec3 uKolor;
  uniform vec3 uAkcent;
  uniform float uIntensywnosc;
  uniform vec3 uOczyKolor;
  uniform float uOczySila;
  uniform float uWejscie;
  uniform float uOczyY;
  uniform float uBustBottom;
  varying vec3 vBind;
  float hash31(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }
  float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }
  // rozpad popiersia: pełne od obojczyków w górę, niżej coraz mniejsze i rzadsze okrągłe cząstki
  // front rozpadu w kształcie V: barki rozsypują się wcześniej niż środek klatki, cząstki kończą się nad krawędzią siatki
  float bustKeep() {
    float top = uOczyY - 0.16;
    float lo = max(uOczyY - 0.42, uBustBottom + 0.01);
    float d = (top - vBind.y) + 1.6 * max(abs(vBind.x) - 0.06, 0.0);
    return 1.0 - smoothstep(0.0, max(top - lo, 0.08), d);
  }
  // wejście: materializacja od góry głowy w dół
  float entryKeep() {
    return smoothstep(0.0, 1.0, uWejscie * 1.6 - (1.0 - clamp((vBind.y - uOczyY + 0.35) / 0.55, 0.0, 1.0)) * 0.6);
  }
`;

/** Funkcje wzorów skóry (tylko materiał skóry). */
const WZORY = /* glsl */ `
  // współrzędne powierzchni głowy w metrach: u — obwód wokół osi pionowej, v — wysokość (nad środkiem czaszki
  // długość łuku po kopule), środek czaszki nad oczami; x = kąt (rad), y = v, z = odległość od środka
  vec3 headCoords(vec3 b) {
    vec3 c = b - vec3(0.0, uOczyY + 0.025, 0.012);
    float ang = atan(c.x, c.z);
    float r = length(c);
    float v = c.y > 0.0 ? r * asin(clamp(c.y / max(r, 1e-4), 0.0, 1.0)) : c.y;
    return vec3(ang, v, r);
  }
  float segDist(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
  }
  // ścieżki obwodu: każda krawędź komórki to połączenie (hash krawędzi), ścieżki biegną od środka do aktywnych
  // krawędzi — sieć jest spójna i rozgałęziona (nie kratka); narożniki ścięte pod 45°, końce z polami lutowniczymi,
  // rozgałęzienia z przelotkami. x = ścieżka, y = pole/przelotka, z = hash komórki
  vec3 pcbTraces(vec2 p, float density, float width) {
    vec2 id = floor(p);
    vec2 f = fract(p) - 0.5;
    float eR = step(hash21(id + vec2(0.5, 0.0)), density);
    float eL = step(hash21(id - vec2(0.5, 0.0)), density);
    float eU = step(hash21(id + vec2(0.0, 0.5)), density);
    float eD = step(hash21(id - vec2(0.0, 0.5)), density);
    float aa = 0.5 * (fwidth(p.x) + fwidth(p.y));
    float n = eR + eL + eU + eD;
    float corner = step(abs(eR + eL - 1.0), 0.1) * step(abs(eU + eD - 1.0), 0.1);
    float d;
    if (corner > 0.5) {
      // dwa połączenia pod kątem prostym — ścieżka na skos (45°) między środkami krawędzi
      d = segDist(f, vec2(eR > 0.5 ? 0.5 : -0.5, 0.0), vec2(0.0, eU > 0.5 ? 0.5 : -0.5));
    } else {
      float dh = (f.x > 0.0 ? eR : eL) > 0.5 ? abs(f.y) : 1.0;
      float dv = (f.y > 0.0 ? eU : eD) > 0.5 ? abs(f.x) : 1.0;
      d = min(dh, dv);
    }
    float trace = 1.0 - smoothstep(width - aa, width + aa, d);
    float node = (step(0.5, n) * step(n, 1.5) + step(2.5, n));
    float r = length(f);
    float pad = node * (1.0 - smoothstep(width * 1.7 - aa, width * 1.7 + aa, r));
    float hole = step(2.5, n) * (1.0 - smoothstep(width * 0.7 - aa, width * 0.7 + aa, r)) * 0.4;
    // za drobne na ekranie (daleko, telefon) — wygaszone zamiast migotania
    float fade = 1.0 - smoothstep(width * 0.9, width * 2.2, aa);
    return vec3(max(trace, pad) * (1.0 - hole * 0.75) * fade, pad * fade, hash21(id));
  }
  // układ scalony w komórce magistrali: korpus, obrys i rzędy nóżek
  vec2 icChip(vec2 p, float h, float aa) {
    vec2 f = fract(p) - 0.5;
    vec2 q = h > 0.965 ? f.yx : f;
    vec2 hs = vec2(0.3, 0.16);
    vec2 dd = abs(q) - hs;
    float box = max(dd.x, dd.y);
    float body = 1.0 - smoothstep(-aa, aa, box);
    float edge = 1.0 - smoothstep(0.012, 0.012 + 2.0 * aa, abs(box));
    float pins = step(hs.y, abs(q.y)) * step(abs(q.y), hs.y + 0.08) * step(abs(q.x), hs.x - 0.03) * step(0.45, fract(q.x * 13.0));
    return vec2(edge + body * 0.18, pins);
  }
  // sieć neuronowa na powierzchni: węzły w komórkach połączone z sąsiadami cienkimi liniami (bez pętli Woronoja 3D)
  vec2 neuralWeb(vec2 p, float t, float aa) {
    vec2 id = floor(p);
    vec2 pts[9];
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 c = id + vec2(float(x), float(y));
        vec2 h = hash22(c);
        pts[(y + 1) * 3 + (x + 1)] = c + 0.5 + (h - 0.5) * 0.75 + 0.05 * sin(t * (0.3 + h.yx) + h * 6.28);
      }
    }
    float w = 0.014 + aa;
    float lines = 0.0;
    for (int i = 0; i < 9; i++) {
      if (i == 4) continue;
      float len = length(pts[i] - pts[4]);
      lines += (1.0 - smoothstep(0.0, w, segDist(p, pts[4], pts[i]))) * smoothstep(1.3, 0.7, len);
    }
    lines += (1.0 - smoothstep(0.0, w, segDist(p, pts[1], pts[3]))) * smoothstep(1.3, 0.7, length(pts[1] - pts[3]));
    lines += (1.0 - smoothstep(0.0, w, segDist(p, pts[1], pts[5]))) * smoothstep(1.3, 0.7, length(pts[1] - pts[5]));
    lines += (1.0 - smoothstep(0.0, w, segDist(p, pts[7], pts[3]))) * smoothstep(1.3, 0.7, length(pts[7] - pts[3]));
    lines += (1.0 - smoothstep(0.0, w, segDist(p, pts[7], pts[5]))) * smoothstep(1.3, 0.7, length(pts[7] - pts[5]));
    float node = 0.0;
    for (int i = 0; i < 9; i++) {
      vec2 d = p - pts[i];
      float spark = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(t * 2.1 + hash21(pts[i]) * 40.0), 6.0);
      node += exp(-dot(d, d) * 900.0) * spark;
    }
    return vec2(min(lines, 1.0), node);
  }
  float valueNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // wypukłość z pochodnych ekranowych (jak perturbNormalArb w three), wysokość w metrach
  vec3 bumpFromHeight(vec3 surfPos, vec3 surfNorm, float h) {
    vec3 sx = dFdx(surfPos);
    vec3 sy = dFdy(surfPos);
    vec3 r1 = cross(sy, surfNorm);
    vec3 r2 = cross(surfNorm, sx);
    float det = dot(sx, r1);
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * surfNorm - grad);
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

/**
 * Odrzucenie fragmentów rozpadu (wspólne dla skóry i dodatków): okrągłe cząstki u dołu popiersia (kule w komórkach
 * 3D przecięte powierzchnią — kółka różnej wielkości), coraz mniejsze i rzadsze ku dołowi; materializacja przy wejściu.
 */
const ROZPAD = /* glsl */ `
  #include <clipping_planes_fragment>
  float keepP = bustKeep() * entryKeep();
  vec3 cellP = vBind * 230.0;
  float hashP = hash31(floor(cellP));
  if (keepP < 0.999) {
    float radiusP = 0.88 * sqrt(keepP) * (0.45 + 0.55 * hashP);
    if (hashP > keepP * 1.1 + 0.02 || length(fract(cellP) - 0.5) > radiusP) discard;
  }
`;

/**
 * Skóra: maska twarzy (odbarwione szkło o fakturze skóry) i przezroczysta szklana czaszka z wnętrzem obwodów,
 * szwy paneli z wypukłością, chłodny obrys fresnela, bursztynowa kontra, świecące cząstki rozpadu.
 */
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
  m.roughness = 0.5;
  m.metalness = 0;
  m.sheen = 0;
  m.iridescence = 0;
  // szklana powłoka: ostre, cienkie odbicia pasów światła studia (bez plamy „pokoju” na czole)
  m.clearcoat = 0.12;
  m.clearcoatRoughness = 0.4;
  m.specularIntensity = 0.4;
  m.envMapIntensity = 1;
  m.onBeforeCompile = (shader) => {
    podepnijUniformy(shader, u);
    wstrzyknijWierzcholki(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SZUM}\n${WZORY}`)
      .replace("#include <clipping_planes_fragment>", ROZPAD)
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
  vec3 robotGlow = vec3(0.0);
  {
    vec3 hc = headCoords(vBind);
    float ang = hc.x;
    float dy = vBind.y - uOczyY;
    vec2 uvH = vec2(ang * 0.1, hc.y);
    vec3 view = normalize(vViewPosition);
    float ndv = clamp(dot(normal, view), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 3.0);

    // --- maska twarzy: owal od linii włosów do brody, od skroni do skroni; poza nim szklana czaszka ---
    // owal maski: od połowy czoła do brody, skronie już szklane
    float oval = length(vec2(ang / 0.86, (dy + 0.03) / 0.096));
    float faceMask = 1.0 - smoothstep(0.96, 1.0, oval);
    float glassZone = 1.0 - faceMask;
    float aaO = fwidth(oval);
    float seam = 1.0 - smoothstep(0.0, 0.006 + aaO, abs(oval - 1.0));
    // panele maski: szew nad łukami brwiowymi i ukośne szwy policzków (od kąta oka ku żuchwie)
    vec2 faceM = vec2(abs(ang) * 0.1, dy);
    float aaM = fwidth(dy) + fwidth(faceM.x);
    float browSeam = (1.0 - smoothstep(0.0, 0.0007 + aaM, abs(dy - 0.036))) * (1.0 - smoothstep(0.045, 0.06, faceM.x));
    float cheekSeam = 1.0 - smoothstep(0.0, 0.0007 + aaM, segDist(faceM, vec2(0.043, -0.03), vec2(0.064, -0.112)));
    seam = max(seam, max(browSeam, cheekSeam) * faceMask);
    // szew środkowy na kopule czaszki i poziomy szew na potylicy
    float crown = (1.0 - smoothstep(0.0, 0.0012 + fwidth(uvH.x), abs(uvH.x))) * smoothstep(0.06, 0.09, uvH.y) * step(0.0, cos(ang) + 0.2);
    float napeSeam = (1.0 - smoothstep(0.0, 0.0012 + fwidth(uvH.y), abs(uvH.y + 0.035))) * smoothstep(0.2, -0.4, cos(ang));
    seam = max(seam, max(crown, napeSeam)) * step(-0.19, dy);

    // --- zgrupowania obwodów: skronie, czoło, potylica, szyja; środek twarzy czysty ---
    float temples = smoothstep(0.55, 0.85, abs(ang)) * (1.0 - smoothstep(0.06, 0.13, dy)) * smoothstep(-0.07, -0.01, dy);
    float forehead = smoothstep(0.05, 0.1, dy);
    float cheeks = smoothstep(0.35, 0.7, abs(ang)) * smoothstep(-0.11, -0.06, dy) * (1.0 - smoothstep(-0.03, 0.0, dy));
    float cluster = valueNoise(uvH * 34.0);
    float zone = clamp(max(max(temples, forehead), cheeks) * 0.8 + glassZone + faceMask * 0.5, 0.0, 1.0);
    zone *= 0.55 + 0.75 * cluster;
    float sideBias = mix(0.25, 1.0, smoothstep(-0.05, 0.55, ang));
    zone *= mix(1.0, sideBias, faceMask);
    // hierarchia: najgęściej na czaszce, szyja słabiej, klatka i bark tylko ślad (bohaterem jest głowa)
    float bodyFade = mix(0.25, 1.0, smoothstep(-0.27, -0.09, dy));
    zone *= bodyFade;

    // --- wnętrze z paralaksą: warstwy pod szkłem przesuwają się względem powierzchni zgodnie z kierunkiem widzenia ---
    vec3 tangentU = vec3(cos(ang), 0.0, -sin(ang));
    vec2 viewUv = vec2(dot(view, tangentU), view.y) / max(ndv, 0.25);
    vec2 uvDeep = uvH - viewUv * 0.0045;
    vec2 uvMid = uvH - viewUv * 0.0018;
    float t = uCzas;

    vec3 fine = pcbTraces(uvDeep * 78.0, 0.36 + 0.36 * cluster, 0.055);
    vec3 bus = pcbTraces(uvMid * 34.0 + 7.3, 0.42, 0.075);
    float chipCell = hash21(floor(uvMid * 34.0 + 7.3) + 3.7);
    // pochodne ekranowe liczone poza gałęziami (w gałęziach zależnych od piksela są niezdefiniowane)
    float aaBus = 0.5 * (fwidth(uvMid.x) + fwidth(uvMid.y)) * 34.0;
    float aaWeb = 0.5 * (fwidth(uvH.x) + fwidth(uvH.y)) * 52.0;
    vec2 chip = chipCell > 0.87 ? icChip(uvMid * 34.0 + 7.3, chipCell, aaBus) : vec2(0.0);
    // impulsy: pakiety światła biegnące po magistralach (front fali w poprzek planszy)
    vec2 pb = uvMid * 34.0;
    float packet = smoothstep(0.93, 1.0, fract((pb.x * 0.41 + pb.y * 0.73) * 0.22 - t * 0.28 + hash21(floor(pb / 7.0)) * 3.0));
    float packetFine = smoothstep(0.9, 1.0, fract((uvDeep.x * 120.0 * 0.3 - uvDeep.y * 120.0 * 0.5) * 0.05 + t * 0.35 + fine.z * 0.3));

    // sieć neuronowa na powierzchni szkła (tylko w strefach — oszczędność na środku twarzy)
    vec2 web = vec2(0.0);
    float webZone = clamp(glassZone * 0.9 + faceMask * 0.85 + temples * 0.5 + forehead * 0.4, 0.0, 1.0) * step(-0.24, dy);
    if (webZone > 0.02) web = neuralWeb(uvH * 52.0, t, aaWeb) * webZone;

    // --- materiał bazowy: maska = chłodne odbarwione szkło z fakturą skóry; czaszka = ciemne szkło ---
    float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
    // porcelanowo-szklana maska: jasna, chłodna, z przygaszonym kontrastem tekstury (usta i bruzdy nadal czytelne)
    vec3 maskAlbedo = vec3(0.4, 0.49, 0.6) * (0.55 + 0.55 * lum);
    vec3 glassAlbedo = vec3(0.012, 0.02, 0.032);
    diffuseColor.rgb = mix(glassAlbedo, diffuseColor.rgb * vec3(1.0, 0.97, 0.94), faceMask);
    // ścieżki i układy na masce lekko ciemniejsze (wtopione w szkło)
    // ścieżki wytrawione pod porcelaną na całej masce (słabo w środku twarzy, mocniej ku skroniom i policzkom)
    float etch = fine.x * (0.15 + 0.85 * zone);
    diffuseColor.rgb *= max(1.0 - faceMask * (bus.x * zone * 0.3 + etch * 0.22) - seam * 0.6, 0.2);
    roughnessFactor = mix(0.2, 0.55, faceMask) + seam * 0.2;

    // szwy paneli wgłębione (wypukłość w metrach)
    normal = bumpFromHeight(-vViewPosition, normal, -seam * 0.00035 + faceMask * (valueNoise(uvH * 380.0) - 0.5) * 0.00018);

    // --- emisja ---
    float key = smoothstep(-0.3, 0.75, normal.x);
    vec3 cool = mix(uKolor, vec3(0.75, 0.95, 1.0), 0.35);
    vec3 warm = uAkcent;
    vec3 tint = mix(cool, warm, key * 0.65);
    float boost = 0.75 + 0.6 * uIntensywnosc;
    float inner = glassZone + faceMask * 0.3;
    // drobne ścieżki głęboko (przygaszone, z poświatą rozproszenia w szkle)
    robotGlow += cool * fine.x * zone * inner * (0.75 + 1.8 * packetFine) * boost;
    robotGlow += mix(cool, warm, step(0.8, fine.z)) * fine.y * zone * inner * 0.45;
    // magistrale płycej: wyraźne, z jaśniejszymi pakietami i polami
    robotGlow += tint * bus.x * zone * (0.6 + 2.8 * packet) * (glassZone + faceMask * 0.12) * boost;
    robotGlow += mix(cool, warm, step(0.72, bus.z)) * bus.y * zone * (glassZone + faceMask * 0.4) * 0.7;
    robotGlow += (cool * chip.x * 0.8 + warm * chip.y * 0.9) * zone * (glassZone + faceMask * 0.4);
    // sieć neuronowa na powierzchni: cienkie linie i iskrzące węzły
    robotGlow += (cool * web.x * 0.9 + mix(vec3(0.9, 0.97, 1.0), warm, step(0.35, hash21(floor(uvH * 52.0)))) * web.y * 3.6) * boost * bodyFade;
    // rozproszenie światła we wnętrzu szkła, delikatny chłód pod maską i cienki obrys
    float rim = pow(1.0 - ndv, 4.5);
    robotGlow += uKolor * glassZone * (0.03 + 0.06 * fres) * boost;
    // światło przenikające przez cienkie krawędzie maski (nos, kości policzkowe, kontur) — szkło zamiast plastiku
    robotGlow += cool * faceMask * (0.015 + 0.22 * pow(1.0 - ndv, 2.2) + etch * (0.03 + 0.3 * packetFine)) * boost;
    robotGlow += cool * seam * 0.5 * boost;
    robotGlow += mix(cool, warm, key * 0.85) * rim * (0.45 + 0.3 * uIntensywnosc);
    // iskry na krawędzi rozpadu popiersia: pozostałe cząstki żarzą się
    robotGlow += mix(cool, warm, step(0.7, hashP)) * (1.0 - keepP) * 1.1;
  }`,
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n  totalEmissiveRadiance += robotGlow;")
      // ogranicznik jasności: ostre odblaski świateł punktowych nie przepełniają bufora half-float (czarne plamki w bloomie)
      .replace("#include <opaque_fragment>", "outgoingLight = min(outgoingLight, vec3(6.0));\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "nexus-skora-szklo-7";
  return m;
}

/** Brwi, rzęsy (i włosy, gdy są widoczne): ten sam rozpad i materializacja, grafitowe szkło z chłodnym obrysem. */
export function materialDodatku(stary: THREE.MeshStandardMaterial, u: UniformySzkla, wlosy: boolean): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, stary);
  m.name = wlosy ? "nexus-wlosy" : "nexus-dodatek";
  m.roughness = 0.45;
  m.color.setRGB(0.14, 0.16, 0.2);
  if (!wlosy) {
    // brwi i rzęsy przygaszone (półprzezroczyste) — ślad mimiki bez „ludzkiego” włosia
    m.transparent = true;
    m.opacity = 0.55;
    m.depthWrite = false;
  }
  m.onBeforeCompile = (shader) => {
    podepnijUniformy(shader, u);
    wstrzyknijWierzcholki(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SZUM}`)
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\n  if (hash31(floor(vBind * 140.0)) > bustKeep() * entryKeep() * 1.25) discard;",
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n  diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)));",
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
  {
    float fres = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
    totalEmissiveRadiance += mix(uKolor, vec3(0.8, 0.95, 1.0), 0.4) * fres * ${wlosy ? "0.5" : "0.12"};
  }`,
      );
  };
  m.customProgramCacheKey = () => (wlosy ? "nexus-wlosy-2" : "nexus-dodatek-2");
  return m;
}

/** Środki tęczówek w UV tekstury oka MakeHuman (dwa oczy na jednej teksturze) i promień tęczówki. */
const TECZOWKI = { a: [0.705, 0.298], b: [0.289, 0.71], r: 0.112 } as const;

/**
 * Oczy jak soczewki optyczne: ciemne szkło twardówki, biało-gorący rdzeń źrenicy, bursztynowy pierścień z promienistymi
 * włóknami i przesłoną (segmenty powoli się obracają), cienki chłodny pierścień na obrzeżu tęczówki; połysk soczewki.
 */
export function materialOka(stary: THREE.MeshStandardMaterial, u: UniformySzkla): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, stary);
  m.name = "nexus-oko";
  m.roughness = 0.08;
  m.clearcoat = 1;
  m.clearcoatRoughness = 0.06;
  m.specularIntensity = 1;
  const lens = /* glsl */ `
    vec2 cA = vec2(${TECZOWKI.a[0]}, ${TECZOWKI.a[1]});
    vec2 cB = vec2(${TECZOWKI.b[0]}, ${TECZOWKI.b[1]});
    vec2 dEye = distance(vMapUv, cA) < distance(vMapUv, cB) ? vMapUv - cA : vMapUv - cB;
    float qR = length(dEye) / ${TECZOWKI.r};
    float angE = atan(dEye.y, dEye.x);
    float irisM = 1.0 - smoothstep(0.96, 1.04, qR);
  `;
  m.onBeforeCompile = (shader) => {
    podepnijUniformy(shader, u);
    wstrzyknijWierzcholki(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SZUM}`)
      .replace(
        "#include <map_fragment>",
        /* glsl */ `#include <map_fragment>
  {
    ${lens}
    // twardówka: ciemne szkło grafitowe; tęczówka: prawie czarna baza pod emisją
    vec3 sclera = vec3(0.07, 0.085, 0.1) + vec3(0.03, 0.06, 0.08) * (1.0 - smoothstep(1.0, 2.2, qR));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.9, 0.0);
  }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
  {
    ${lens}
    float t = uCzas;
    vec3 hot = vec3(1.0, 0.93, 0.82);
    vec3 amber = mix(vec3(1.0, 0.55, 0.18), uOczyKolor, 0.25);
    vec3 cool = mix(uKolor, vec3(0.7, 0.95, 1.0), 0.4);
    float aaE = fwidth(qR) + 0.01;
    // rdzeń: biało-gorący punkt w ciemnej źrenicy
    float core = exp(-qR * qR * 60.0);
    float pupilRing = (1.0 - smoothstep(0.0, aaE * 2.0, abs(qR - 0.3)));
    // pierścień bursztynowy: włókna promieniste i segmenty przesłony
    float fibers = 0.55 + 0.45 * sin(angE * 47.0 + sin(angE * 7.0) * 2.0);
    float blades = step(0.18, fract(angE * 12.0 / 6.2832 + t * 0.03));
    float amberBand = smoothstep(0.32, 0.42, qR) * (1.0 - smoothstep(0.78, 0.86, qR));
    // obrzeże: cienki chłodny pierścień z podziałką
    float limbal = 1.0 - smoothstep(0.0, aaE * 1.5, abs(qR - 0.92));
    float ticks = step(0.5, fract(angE * 36.0 / 6.2832)) * (1.0 - smoothstep(0.0, 0.05 + aaE, abs(qR - 0.84)));
    float pulse = 0.85 + 0.15 * sin(t * 2.6);
    float power = (0.55 + uOczySila) * pulse;
    vec3 e = hot * (core * 0.0 + pupilRing * 0.0);
    e += amber * amberBand * fibers * 0.55;
    e += cool * limbal * 0.6 + hot * core * 0.9;
    // poświata wokół tęczówki na szkle twardówki
    e += vec3(0.0);
    totalEmissiveRadiance += e * power;
  }`,
      )
      .replace("#include <opaque_fragment>", "outgoingLight = min(outgoingLight, vec3(6.0));\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "nexus-oko-4";
  return m;
}

/**
 * Otoczenie studyjne do odbić szkła: ciemna kopuła i kilka pasów światła (chłodny klucz z lewej góry, wąskie
 * bursztynowe pasy kontry z prawej-tyłu, chłodny obrys z lewej-tyłu, słaby pas górny). Daje cienkie, kinowe
 * refleksy na szklanej powłoce zamiast plamy „pokoju” na czole. Zwraca scenę do PMREMGenerator.fromScene.
 */
export function createStudioEnvironment(akcent: THREE.ColorRepresentation): THREE.Scene {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.006, 0.009, 0.016), side: THREE.BackSide }),
  );
  scene.add(dome);
  const strip = (w: number, h: number, color: THREE.Color, pos: [number, number, number]): void => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  strip(5, 1.4, new THREE.Color(0.75, 0.9, 1.1).multiplyScalar(2.2), [-7, 5, 6]);
  strip(0.45, 9, new THREE.Color(akcent).multiplyScalar(4), [8, 0.5, -4]);
  strip(0.25, 9, new THREE.Color(akcent).multiplyScalar(2.5), [6, 0.5, -7]);
  strip(0.35, 9, new THREE.Color(0.35, 0.85, 1.2).multiplyScalar(2.6), [-8, 0.5, -4]);
  strip(9, 0.18, new THREE.Color(0.8, 0.9, 1.0).multiplyScalar(0.9), [0, 9, 2]);
  return scene;
}

/** Zwolnienie geometrii i materiałów sceny otoczenia po wygenerowaniu PMREM. */
export function disposeScene(scene: THREE.Scene): void {
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
  });
}
