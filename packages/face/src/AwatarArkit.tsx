import type * as React from "react";
// @nexus-ziko/face — twarz z głowy ARKit (52 klucze ARKit + 14 wizem Oculus, gałki oczne, zęby, język, szkielet) sterowana
// silnikiem TalkingHead (MIT) w trybie avatarOnly wewnątrz obecnego Canvas R3F: mruganie, sakkady, kontakt wzrokowy,
// nastroje i oddech daje TalkingHead, a usta — harmonogram wizem z tekstu (czas z dźwięku albo tempo tekstowe).
// Reakcje: nastrój → mimika, nasłuch → kontakt wzrokowy i pochylenie, myślenie → spojrzenie w górę i w bok, mowa
// użytkownika → skinienia w pauzach, nowa wiadomość → uniesienie brwi i spojrzenie na rozmówcę. Wygląd: „szklana AI”
// (szklo.ts), własne światła i otoczenie PMREM.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { TalkingHead } from "@met4citizen/talkinghead";
import type { Emocja, PlecAsystenta, StanAsystenta } from "@nexus-ziko/contracts";
import { stanySwiatla } from "@nexus-ziko/ui";
import { AKCENT } from "./paleta";
import { celeMimiki, gestyDlaNastroju, gestyDlaStanu, obrotGestu, type Gest } from "./ekspresja";
import { pustaProbka } from "./harmonogram";
import { LipsyncPl, WIZEMY } from "./lipsync-pl";
import { materialDodatku, materialOka, materialSkory, utworzUniformy, type UniformySzkla } from "./szklo";
import type { GeometriaGlowy, SygnalyTwarzy } from "./sygnaly";

/** Model MPFB/ARKit: oczy i szyja w pozie spoczynkowej (metry). */
const OCZY_MODELU = new THREE.Vector3(0, 1.6515, 0.127);
const SZYJA_MODELU = new THREE.Vector3(0, 1.496, 0.005);
/**
 * Awatar zostaje w swoich jednostkach (metry, bez transformacji rodzica): TalkingHead równoważy biodra według obwiedni
 * w przestrzeni świata, więc przesunięty albo przeskalowany rodzic wpada w sprzężenie zwrotne. Reszta sceny (tło)
 * jest dopasowywana do głowy przez UKLAD_TLA_ARKIT: skala 1/5,8 (głowa ≈ 1,5 jednostki tła) i oczy w punkcie oczu tła.
 */
export const OCZY_ARKIT: [number, number, number] = [OCZY_MODELU.x, OCZY_MODELU.y, OCZY_MODELU.z];
const SKALA_TLA = 1 / 5.8;
/** Punkt oczu w układzie tła (dawna scena: głowa ≈ 1,5 jednostki, oczy w (0; 0,25; 0,6)). */
const OCZY_TLA = new THREE.Vector3(0, 0.25, 0.6);
export const UKLAD_TLA_ARKIT: { skala: number; pozycja: [number, number, number] } = {
  skala: SKALA_TLA,
  pozycja: [OCZY_MODELU.x - OCZY_TLA.x * SKALA_TLA, OCZY_MODELU.y - OCZY_TLA.y * SKALA_TLA, OCZY_MODELU.z - OCZY_TLA.z * SKALA_TLA],
};

/** Geometria głowy ARKit do kadrowania (z włosami): czubek 0,135 m nad oczami, broda 0,125 m pod, szerokość 0,2 m. */
export const GLOWA_ARKIT: GeometriaGlowy = {
  oczy: OCZY_ARKIT,
  gora: OCZY_MODELU.y + 0.135,
  dol: OCZY_MODELU.y - 0.125,
  szerokosc: 0.2,
};

/** Nastrój rozmowy → nastrój TalkingHead (własne: zaskoczenie, namysł, powaga). */
const NASTROJ_TH: Record<string, string> = {
  neutralny: "neutral",
  radosc: "happy",
  smutek: "sad",
  alarm: "fear",
  powaga: "powaga",
  zaskoczenie: "zaskoczenie",
  namysl: "namysl",
};

let meshoptPodpiety = false;
/** TalkingHead tworzy własny GLTFLoader bez dekodera Meshopt — podpinamy dekoder do każdego parsera glTF. */
function podepnijMeshopt(): void {
  if (meshoptPodpiety) return;
  meshoptPodpiety = true;
  const parse = GLTFLoader.prototype.parse;
  GLTFLoader.prototype.parse = function (this: GLTFLoader, ...args: Parameters<GLTFLoader["parse"]>) {
    if (!this.meshoptDecoder) this.setMeshoptDecoder(MeshoptDecoder);
    return parse.apply(this, args);
  };
}

interface Nakladka {
  klucz: string;
  start: number;
  czas: number;
  wartosc: number;
}

export interface WlasciwosciAwatara {
  url: string;
  plec: PlecAsystenta;
  stan: StanAsystenta;
  emocja?: (Emocja & { ts: number }) | null;
  sygnaly: SygnalyTwarzy;
  /** błąd wczytania modelu — rodzic wraca do twarzy glTF */
  naBlad: (blad: unknown) => void;
  /** geometria głowy zmierzona na wczytanym modelu (kadr kamery dopasowany do wzrostu i fryzury) */
  naGeometrie?: (g: GeometriaGlowy) => void;
}

export function AwatarArkit({ url, plec, stan, emocja = null, sygnaly, naBlad, naGeometrie }: WlasciwosciAwatara): React.JSX.Element {
  const { camera, gl, scene } = useThree();
  const kotwica = useMemo(() => new THREE.Group(), []);
  const glowa = useRef<TalkingHead | null>(null);
  const gotowyOd = useRef(0);
  const uniformy = useMemo(() => utworzUniformy(stanySwiatla.bezczynny.kolor, AKCENT, OCZY_MODELU.y), []);
  const gesty = useRef<Gest[]>([]);
  const nakladki = useRef<Nakladka[]>([]);
  const probka = useMemo(() => pustaProbka(), []);
  const stanPoprz = useRef<StanAsystenta | null>(null);
  const emocjaPoprz = useRef(0);
  const wiadomoscPoprz = useRef(sygnaly.wiadomoscUzytkownikaMs);
  const nastrojTH = useRef("neutral");
  const mowilPoprz = useRef(false);
  const uzytkownik = useRef({ mowiOd: 0, ciszaOd: 0, ostatnieSkinienie: 0 });
  const myslenieSpojrzenie = useRef(0);
  const sledzenie = useRef(new THREE.Vector3());
  const szyjaSpoczynek = useRef(SZYJA_MODELU.clone());
  const naGeometrieRef = useRef(naGeometrie);
  naGeometrieRef.current = naGeometrie;
  const naBladRef = useRef(naBlad);
  naBladRef.current = naBlad;

  // otoczenie PMREM (odbicia „szkła”) tylko dla tej twarzy; przywracane przy odmontowaniu
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const otoczenie = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const poprzednie = scene.environment;
    const poprzedniaSila = scene.environmentIntensity;
    scene.environment = otoczenie;
    scene.environmentIntensity = 0.3;
    return () => {
      scene.environment = poprzednie;
      scene.environmentIntensity = poprzedniaSila;
      otoczenie.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  // TalkingHead: ładowanie dynamiczne (kod tylko w przeglądarce, osobny fragment paczki), model, materiały
  useEffect(() => {
    let zyje = true;
    let h: TalkingHead | null = null;
    void (async () => {
      const { TalkingHead: Th } = await import("@met4citizen/talkinghead");
      podepnijMeshopt();
      h = new Th(gl.domElement, {
        avatarOnly: true,
        avatarOnlyScene: kotwica,
        avatarOnlyCamera: camera,
        lipsyncModules: [],
        lipsyncLang: "pl",
        modelFPS: 60,
        avatarMood: "neutral",
        avatarIdleEyeContact: 0.55,
        avatarIdleHeadMove: 0.6,
        avatarSpeakingEyeContact: 0.8,
        avatarSpeakingHeadMove: 0.7,
      });
      h.lipsync.pl = new LipsyncPl();
      // mrugnięcia częściej niż domyślnie (co 0,8–4,5 s) — twarz ma wyglądać na żywą od pierwszej chwili
      for (const alt of h.animTemplateBlink.alt) alt.delay = [800, 4500, 1, 2];
      dodajNastroje(h);
      await h.showAvatar({
        url,
        body: plec === "k" ? "F" : "M",
        avatarMood: "neutral",
        lipsyncLang: "pl",
        // powieki męskiej głowy MPFB są nisko — lekkie otwarcie oczu, żeby spojrzenie nie było senne
        ...(plec === "m" ? { baseline: { eyeWideLeft: 0.18, eyeWideRight: 0.18 } } : {}),
      });
      if (!zyje) {
        h.dispose();
        return;
      }
      przygotujModel(h, uniformy);
      glowa.current = h;
      gotowyOd.current = performance.now();
      const g = zmierzGlowe(h);
      szyjaSpoczynek.current.copy(g.szyja);
      naGeometrieRef.current?.(g.glowa);
      // diagnostyka testów wizualnych (tylko z parametrem ?diag): dostęp do awatara i kotwicy w konsoli
      if (new URLSearchParams(window.location.search).has("diag")) {
        (window as unknown as Record<string, unknown>).__nexusArkit = { glowa: h, kotwica, kamera: camera };
      }
    })().catch((blad: unknown) => {
      if (zyje) naBladRef.current(blad);
    });
    return () => {
      zyje = false;
      h?.dispose();
      glowa.current = null;
    };
  }, [url, plec, camera, gl, kotwica, uniformy]);

  useFrame((state, delta) => {
    const h = glowa.current;
    const teraz = performance.now();
    const czas = state.clock.elapsedTime;
    const s = stanySwiatla[stan];

    // materializacja przy wejściu
    uniformy.uWejscie.value = h ? Math.min(1, (teraz - gotowyOd.current) / 1600) : 0;
    uniformy.uCzas.value = czas;
    if (!h) return;

    // --- zdarzenia → reakcje ---
    if (stanPoprz.current !== stan) {
      const poprz = stanPoprz.current;
      stanPoprz.current = stan;
      gesty.current.push(...gestyDlaStanu(stan, czas));
      if (stan === "nasluch") h.makeEyeContact(6000);
      if (stan === "myslenie") {
        spojrzWBok(h, gl.domElement);
        myslenieSpojrzenie.current = teraz;
      }
      if (stan === "mowa" || (poprz === "myslenie" && stan === "bezczynny")) h.makeEyeContact(3000);
    }
    // myślenie dłuższe niż 2,5 s: kolejne spojrzenie (jak człowiek, który szuka myśli)
    if (stan === "myslenie" && teraz - myslenieSpojrzenie.current > 2500) {
      spojrzWBok(h, gl.domElement);
      myslenieSpojrzenie.current = teraz;
    }
    if (emocja && emocja.ts !== emocjaPoprz.current) {
      emocjaPoprz.current = emocja.ts;
      gesty.current.push(...gestyDlaNastroju(emocja, czas));
      const nowy = emocja.intensywnosc >= 0.25 ? (NASTROJ_TH[emocja.nastroj] ?? "neutral") : "neutral";
      if (nowy !== nastrojTH.current) {
        nastrojTH.current = nowy;
        h.setMood(nowy);
      }
    }
    // nastrój wygasa razem z mimiką
    const wiek = emocja ? (Date.now() - emocja.ts) / 1000 : 999;
    if (nastrojTH.current !== "neutral" && wiek > 16) {
      nastrojTH.current = "neutral";
      h.setMood("neutral");
    }
    if (sygnaly.wiadomoscUzytkownikaMs !== wiadomoscPoprz.current) {
      // mikroreakcja na nową wiadomość: brwi w górę, spojrzenie na rozmówcę, lekkie cofnięcie głowy
      wiadomoscPoprz.current = sygnaly.wiadomoscUzytkownikaMs;
      nakladki.current.push(
        { klucz: "browInnerUp", start: teraz, czas: 900, wartosc: 0.55 },
        { klucz: "browOuterUpLeft", start: teraz, czas: 900, wartosc: 0.4 },
        { klucz: "browOuterUpRight", start: teraz, czas: 900, wartosc: 0.4 },
        { klucz: "eyeWideLeft", start: teraz, czas: 700, wartosc: 0.25 },
        { klucz: "eyeWideRight", start: teraz, czas: 700, wartosc: 0.25 },
      );
      gesty.current.push({ typ: "cofnij", start: czas, czas: 0.8, sila: 0.35 });
      h.makeEyeContact(2500);
    }
    // mowa użytkownika: kontakt wzrokowy, a w pauzach skinienia („słucham, rozumiem”)
    const glosU = sygnaly.poziomUzytkownika();
    const u = uzytkownik.current;
    if (glosU > 0.12) {
      if (!u.mowiOd) {
        u.mowiOd = teraz;
        h.makeEyeContact(4000);
      }
      u.ciszaOd = 0;
    } else if (u.mowiOd) {
      u.ciszaOd ||= teraz;
      if (teraz - u.ciszaOd > 250 && teraz - u.mowiOd > 700 && teraz - u.ostatnieSkinienie > 1800) {
        gesty.current.push({ typ: "potak", start: czas, czas: 0.8, sila: 0.35 });
        u.ostatnieSkinienie = teraz;
      }
      if (teraz - u.ciszaOd > 1500) u.mowiOd = 0;
    }

    // --- usta: wizemy z harmonogramu (realtime = pierwszeństwo przed animacjami TalkingHead) ---
    const mowi = sygnaly.harmonogram.aktywny(teraz);
    sygnaly.harmonogram.probka(teraz, probka);
    for (const v of WIZEMY) {
      const k = h.mtAvatar[`viseme_${v}`];
      if (!k) continue;
      if (mowi) {
        k.realtime = Math.min(1, probka[v]);
        k.needsUpdate = true;
      } else if (k.realtime !== null) {
        k.realtime = null;
        k.needsUpdate = true;
      }
    }
    // tryb mowy TalkingHead (inne ruchy głowy i oczu przy mówieniu)
    const mowiTeraz = mowi || sygnaly.mowiAudio();
    if (mowiTeraz !== mowilPoprz.current) {
      mowilPoprz.current = mowiTeraz;
      h.isSpeaking = mowiTeraz;
      h.stateName = mowiTeraz ? "speaking" : "idle";
      if (mowiTeraz) h.makeEyeContact(2500);
    }
    // akcent zdania: brwi lekko w górę w rytm mowy; nakładki mikroreakcji
    const akcent = mowi ? sygnaly.harmonogram.akcent(teraz) : 0;
    nakladki.current = nakladki.current.filter((n) => teraz < n.start + n.czas);
    const wartosciNakladek: Record<string, number> = { browInnerUp: 0.18 * akcent };
    for (const n of nakladki.current) {
      const f = (teraz - n.start) / n.czas;
      const w = n.wartosc * Math.sin(Math.PI * Math.min(1, Math.max(0, f)));
      wartosciNakladek[n.klucz] = Math.max(wartosciNakladek[n.klucz] ?? 0, w);
    }
    for (const [klucz, w] of Object.entries(wartosciNakladek)) {
      const k = h.mtAvatar[klucz];
      if (!k) continue;
      if (w > 0.01) {
        k.realtime = Math.min(1, w);
        k.needsUpdate = true;
      } else if (k.realtime !== null) {
        k.realtime = null;
        k.needsUpdate = true;
      }
    }

    // --- animacja TalkingHead (mruganie, sakkady, kontakt wzrokowy, nastroje, oddech, poza) ---
    h.animate(Math.min(delta, 0.1) * 1000);

    // --- głowa: gesty reakcji + rytm mowy, nakładane po pozie TalkingHead (poza liczona od nowa co klatkę) ---
    gesty.current = gesty.current.filter((g) => czas <= g.start + g.czas);
    let rx = 0.035 * akcent;
    let ry = 0;
    let rz = 0;
    for (const g of gesty.current) {
      const [x, y, z] = obrotGestu(g, czas);
      rx += x;
      ry += y;
      rz += z;
    }
    const cele = celeMimiki(stan, emocja, wiek);
    rx += cele.glowa[0] * 0.6;
    rz += cele.glowa[2] * 0.6;
    if (rx || ry || rz) h.objectHead.quaternion.multiply(kw.setFromEuler(eu.set(rx, ry, rz)));
    // parallaksa kursora: głowa delikatnie podąża za wskaźnikiem
    h.objectNeck.quaternion.multiply(kw.setFromEuler(eu.set(-state.pointer.y * 0.04, state.pointer.x * 0.08, 0)));

    // --- kadr: kamera łagodnie podąża za szyją (poza ciała TalkingHead nie wypycha głowy z kadru, a ruchy głowy
    // względem szyi — skinienia, przechylenia — zostają w pełni widoczne). Bazę kadru ustawia KadrKamery. ---
    const baza = camera.userData.kadrBaza as THREE.Vector3 | undefined;
    if (baza) {
      h.objectNeck.getWorldPosition(v1).sub(szyjaSpoczynek.current);
      v1.z = 0;
      // pierwsza klatka: od razu (inny wzrost modelu), potem łagodnie
      sledzenie.current.lerp(v1, teraz - gotowyOd.current < 250 ? 1 : Math.min(1, delta * 0.8));
      camera.position.set(baza.x + sledzenie.current.x, baza.y + sledzenie.current.y, baza.z);
    }

    // --- światło i kolor: stan rozmowy + nastrój ---
    const kolorStanu = kol1.set(s.kolor);
    const kolorOczu = cele.oczyKolor ? kol2.set(cele.oczyKolor) : kolorStanu;
    uniformy.uKolor.value.lerp(cele.oczyKolor ? kol3.copy(kolorStanu).lerp(kolorOczu, 0.5) : kolorStanu, 0.06);
    uniformy.uIntensywnosc.value = THREE.MathUtils.lerp(uniformy.uIntensywnosc.value, s.intensywnosc + (mowiTeraz ? 0.15 : 0), 0.06);
    uniformy.uOczyKolor.value.lerp(kolorOczu, 0.08);
    const pulsOczu = 1 + 0.2 * Math.sin(czas * cele.puls);
    uniformy.uOczySila.value = THREE.MathUtils.lerp(uniformy.uOczySila.value, (0.35 + cele.oczySila * 0.9) * pulsOczu, 0.1);
  });

  return (
    <group>
      <primitive object={kotwica} />
      {/* światło dzielone (kierunki względem głowy na wysokości ~1,65 m): chłodny klucz z lewej góry, ciepła kontra
          z prawej zza głowy, chłodny obrys z lewej-tyłu */}
      <directionalLight position={[-3.4, 3.4, 2.2]} intensity={1.6} color="#dcecff" />
      <directionalLight position={[3.2, 2.9, -2.4]} intensity={2.4} color={AKCENT} />
      <directionalLight position={[-3.4, 3.3, -2.2]} intensity={1.5} color="#6fd6ff" />
      <hemisphereLight args={["#9fb8d8", "#1a1410", 0.35]} />
    </group>
  );
}

const kw = new THREE.Quaternion();
const eu = new THREE.Euler();
const v1 = new THREE.Vector3();
const kol1 = new THREE.Color();
const kol2 = new THREE.Color();
const kol3 = new THREE.Color();

/** Spojrzenie w górę i w bok (szukanie myśli); strona losowa. */
function spojrzWBok(h: TalkingHead, plotno: HTMLElement): void {
  const r = plotno.getBoundingClientRect();
  const strona = Math.random() < 0.5 ? 0.15 : 0.85;
  h.lookAt(r.left + r.width * strona, r.top + r.height * (0.05 + Math.random() * 0.12), 1800 + Math.random() * 900);
}

/** Własne nastroje (na bazie „neutral”): zaskoczenie, namysł, powaga. */
function dodajNastroje(h: TalkingHead): void {
  const baza = h.animMoods.neutral;
  if (!baza) return;
  const nastroj = (baseline: Record<string, number>) => ({ ...baza, baseline: { ...baza.baseline, ...baseline } });
  h.animMoods.zaskoczenie = nastroj({
    browInnerUp: 0.7, browOuterUpLeft: 0.6, browOuterUpRight: 0.6, eyeWideLeft: 0.45, eyeWideRight: 0.45, jawOpen: 0.08, eyesLookDown: 0,
  });
  h.animMoods.namysl = nastroj({
    browInnerUp: 0.35, eyeSquintLeft: 0.2, eyeSquintRight: 0.2, mouthPressLeft: 0.2, mouthPressRight: 0.15, mouthRollLower: 0.1,
    eyesLookUp: 0.2, eyesLookDown: 0,
  });
  h.animMoods.powaga = nastroj({
    browDownLeft: 0.35, browDownRight: 0.35, mouthPressLeft: 0.25, mouthPressRight: 0.25, eyeSquintLeft: 0.15, eyeSquintRight: 0.15,
  });
}

/**
 * Geometria głowy wczytanego modelu w pozie spoczynkowej (po `przygotujModel`, więc z atrybutem `aBind`): oczy z kości,
 * czubek z najwyżej położonego wierzchołka (włosy), broda i szerokość w proporcji do wysokości czubka nad oczami
 * (jak w modelu wzorcowym: czubek 0,135 m, broda 0,125 m, szerokość 0,2 m). Szyja — punkt odniesienia śledzenia.
 */
function zmierzGlowe(h: TalkingHead): { glowa: GeometriaGlowy; szyja: THREE.Vector3 } {
  const oczy = h.objectLeftEye.getWorldPosition(new THREE.Vector3()).add(h.objectRightEye.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
  let czubek = oczy.y + 0.135;
  h.armature?.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const a = o.geometry.getAttribute("aBind") as THREE.BufferAttribute | undefined;
    if (!a) return;
    for (let i = 0; i < a.count; i += 1) {
      // tylko okolica głowy (bez ramion i kucyka opadającego na plecy)
      if (Math.abs(a.getX(i) - oczy.x) < 0.15 && a.getY(i) > czubek) czubek = a.getY(i);
    }
  });
  const nad = czubek - oczy.y;
  return {
    glowa: { oczy: [oczy.x, oczy.y, oczy.z], gora: czubek, dol: oczy.y - nad * (0.125 / 0.135), szerokosc: nad * (0.2 / 0.135) },
    szyja: h.objectNeck.getWorldPosition(new THREE.Vector3()),
  };
}

/**
 * Pozycje wierzchołków w pozie spoczynkowej w metrach modelu (atrybut `aBind` dla masek materiału). Atrybut `position`
 * po kwantyzacji meshopt jest w układzie zakodowanym (dekodowanie siedzi w macierzach kości), więc liczymy pozycję tak,
 * jak robi to three: skinning na CPU raz, przed pierwszą animacją (kości jeszcze w spoczynku), bez kluczy kształtu.
 */
function dodajPozycjeSpoczynkowe(o: THREE.Mesh): void {
  const g = o.geometry;
  if (g.getAttribute("aBind")) return;
  const wplywy = o.morphTargetInfluences ? [...o.morphTargetInfluences] : null;
  if (o.morphTargetInfluences) o.morphTargetInfluences.fill(0);
  o.updateWorldMatrix(true, false);
  const n = g.getAttribute("position").count;
  const dane = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i += 1) {
    o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
    dane[i * 3] = v.x;
    dane[i * 3 + 1] = v.y;
    dane[i * 3 + 2] = v.z;
  }
  if (o.morphTargetInfluences && wplywy) wplywy.forEach((w, i) => (o.morphTargetInfluences![i] = w));
  g.setAttribute("aBind", new THREE.BufferAttribute(dane, 3));
}

/** Materiały „szklanej AI” i obwiednie siatek (popiersie bez nóg nie może obniżyć bioder w TalkingHead). */
function przygotujModel(h: TalkingHead, u: UniformySzkla): void {
  // modele mają różny wzrost (Ona: oczy 1,65 m, On: 1,75 m) — maski materiału liczone od oczu tego modelu
  h.armature?.updateMatrixWorld(true);
  u.uOczyY.value = h.objectLeftEye.getWorldPosition(new THREE.Vector3()).y;
  h.armature?.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    // TalkingHead równoważy biodra wg dolnej krawędzi modelu — przycięte popiersie musi „sięgać” podłogi (y = 0)
    if (o instanceof THREE.SkinnedMesh) {
      o.computeBoundingBox();
      o.boundingBox?.expandByPoint(new THREE.Vector3(0, 0, 0));
    }
    const stary = o.material;
    if (!(stary instanceof THREE.MeshStandardMaterial)) return;
    const nazwa = `${o.name} ${stary.name}`.toLowerCase();
    dodajPozycjeSpoczynkowe(o);
    let nowy: THREE.Material | null = null;
    if (/high-poly|eye(?!brow|lash)/.test(nazwa)) nowy = materialOka(stary, u);
    else if (/ponytail|hair|short0|bob0|afro|long0|braid/.test(nazwa)) nowy = materialDodatku(stary, u, true);
    else if (/eyebrow|eyelash/.test(nazwa)) nowy = materialDodatku(stary, u, false);
    else if (/teeth|tongue/.test(nazwa)) {
      // zęby i język bez zmian koloru (przyciemnione wyglądały na szare); tylko gładsza powierzchnia
      stary.roughness = 0.32;
    } else nowy = materialSkory(stary, u);
    if (nowy) {
      o.material = nowy;
      stary.dispose();
    }
  });
}
