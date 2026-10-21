// @nexus-ziko/face — silnik ekspresji twarzy: cele mimiki z nastroju i stanu, gesty głowy (potakiwanie, przeczenie,
// przechylenie, pochylenie, cofnięcie, spojrzenie), mruganie, mikro-ruchy i oddech. Czysta logika bez React/three.
import type { Emocja, Nastroj, StanAsystenta } from "@nexus-ziko/contracts";

export type RodzajGestu = "potak" | "przecz" | "przechyl" | "pochyl" | "cofnij" | "wgore" | "wdol";

export interface Gest {
  typ: RodzajGestu;
  start: number;
  czas: number;
  sila: number;
}

/** Kolor i siła świecenia oczu oraz pozy twarzy dla nastroju (zob. księga marki: sygnatura stanów). */
export interface CeleMimiki {
  brwi: number;
  usmiech: number;
  zuchwa: number;
  oczyKolor: string;
  oczySila: number;
  /** częstość pulsu oczu i sieci (rad/s) */
  puls: number;
  /** odstęp między mrugnięciami: [min, max] s */
  mrugCo: [number, number];
  /** stały obrót głowy: x (pochylenie), y (odwrócenie), z (przechylenie) */
  glowa: [number, number, number];
}

const NASTROJE: Record<Nastroj, Omit<CeleMimiki, "oczySila"> & { oczySila: number }> = {
  neutralny: { brwi: 0, usmiech: 0, zuchwa: 0, oczyKolor: "", oczySila: 0.3, puls: 1.2, mrugCo: [2.5, 6], glowa: [0, 0, 0] },
  radosc: { brwi: 0.2, usmiech: 0.7, zuchwa: 0.04, oczyKolor: "#ffb060", oczySila: 0.7, puls: 2.2, mrugCo: [2, 5], glowa: [0.02, 0, 0.05] },
  zaskoczenie: { brwi: 0.9, usmiech: 0.1, zuchwa: 0.28, oczyKolor: "#dffbff", oczySila: 1.0, puls: 3, mrugCo: [4, 7], glowa: [-0.06, 0, 0] },
  namysl: { brwi: 0.4, usmiech: 0.05, zuchwa: 0, oczyKolor: "#7b5cff", oczySila: 0.7, puls: 1.6, mrugCo: [3, 6], glowa: [-0.04, 0.08, 0.1] },
  powaga: { brwi: -0.3, usmiech: -0.15, zuchwa: 0, oczyKolor: "#ff6a3c", oczySila: 0.6, puls: 0.9, mrugCo: [3, 7], glowa: [0.05, 0, 0] },
  alarm: { brwi: -0.35, usmiech: -0.1, zuchwa: 0.06, oczyKolor: "#ff1e1e", oczySila: 1.4, puls: 7, mrugCo: [1.2, 2.5], glowa: [0.08, 0, 0] },
  smutek: { brwi: 0.15, usmiech: -0.35, zuchwa: 0, oczyKolor: "#4a7cff", oczySila: 0.4, puls: 0.7, mrugCo: [2, 4], glowa: [0.1, 0, -0.04] },
};

/** Cele mimiki: nastrój (z siłą i zanikiem w czasie) nałożony na stan rozmowy. */
export function celeMimiki(stan: StanAsystenta, emocja: Emocja | null, wiek: number): CeleMimiki {
  const n = NASTROJE[emocja?.nastroj ?? "neutralny"];
  // zanik nastroju: pełna siła przez 6 s, potem wygaszanie do ~20 s
  const zanik = wiek < 6 ? 1 : Math.max(0, 1 - (wiek - 6) / 14);
  const w = (emocja?.intensywnosc ?? 0) * zanik;
  const bazaSila = stan === "mowa" ? 0.5 : stan === "nasluch" ? 0.4 : stan === "myslenie" ? 0.45 : 0.3;
  return {
    brwi: n.brwi * w + (stan === "myslenie" ? 0.15 : 0),
    usmiech: n.usmiech * w + (stan === "mowa" ? 0.06 : 0),
    zuchwa: n.zuchwa * w,
    oczyKolor: w > 0.15 && n.oczyKolor ? n.oczyKolor : "",
    oczySila: bazaSila + (n.oczySila - 0.3) * w,
    puls: 1.2 + (n.puls - 1.2) * w,
    mrugCo: n.mrugCo,
    glowa: [n.glowa[0] * w + (stan === "nasluch" ? 0.03 : 0), n.glowa[1] * w, n.glowa[2] * w + (stan === "myslenie" ? 0.07 : 0)],
  };
}

/** Gesty wywoływane przez zdarzenie: nowy nastrój (reakcja na użytkownika albo ton odpowiedzi) albo zmiana stanu. */
export function gestyDlaNastroju(emocja: Emocja, teraz: number): Gest[] {
  const s = Math.max(0.3, emocja.intensywnosc);
  const g: Gest[] = [];
  // potwierdzenie, że usłyszał: lekkie skinienie
  if (emocja.zrodlo === "uzytkownik") g.push({ typ: "potak", start: teraz, czas: 0.9, sila: 0.45 });
  switch (emocja.nastroj) {
    case "radosc":
      g.push({ typ: "przechyl", start: teraz + 0.2, czas: 1.6, sila: 0.6 * s });
      break;
    case "zaskoczenie":
      g.push({ typ: "cofnij", start: teraz, czas: 1.1, sila: 0.9 * s });
      break;
    case "namysl":
      g.push({ typ: "wgore", start: teraz + 0.1, czas: 2.2, sila: 0.7 * s }, { typ: "przechyl", start: teraz + 0.3, czas: 2.4, sila: 0.5 });
      break;
    case "powaga":
      g.push({ typ: "pochyl", start: teraz, czas: 1.6, sila: 0.5 * s });
      break;
    case "alarm":
      g.push({ typ: "pochyl", start: teraz, czas: 0.7, sila: 1.0 });
      break;
    case "smutek":
      g.push({ typ: "wdol", start: teraz + 0.2, czas: 2.6, sila: 0.7 * s }, { typ: "przecz", start: teraz + 0.5, czas: 1.4, sila: 0.35 });
      break;
    default:
      break;
  }
  return g;
}

export function gestyDlaStanu(stan: StanAsystenta, teraz: number): Gest[] {
  switch (stan) {
    case "nasluch":
      return [{ typ: "pochyl", start: teraz, czas: 1.0, sila: 0.4 }];
    case "myslenie":
      return [{ typ: "przechyl", start: teraz, czas: 1.8, sila: 0.5 }, { typ: "wgore", start: teraz + 0.2, czas: 1.6, sila: 0.4 }];
    case "mowa":
      return [{ typ: "potak", start: teraz + 0.1, czas: 0.8, sila: 0.3 }];
    default:
      return [];
  }
}

/** Obrót głowy (x, y, z) wynikający z gestu w chwili t; obwiednia sinusoidalna, gest kończy się w zerze. */
export function obrotGestu(g: Gest, t: number): [number, number, number] {
  const f = (t - g.start) / g.czas;
  if (f < 0 || f > 1) return [0, 0, 0];
  const env = Math.sin(Math.PI * f);
  const a = g.sila;
  switch (g.typ) {
    case "potak":
      return [0.12 * a * Math.sin(2 * Math.PI * f * 1.5) * env, 0, 0];
    case "przecz":
      return [0, 0.14 * a * Math.sin(2 * Math.PI * f * 2) * env, 0];
    case "przechyl":
      return [0, 0, 0.14 * a * env];
    case "pochyl":
      return [0.11 * a * env, 0, 0];
    case "cofnij":
      return [-0.12 * a * env, 0, 0];
    case "wgore":
      return [-0.09 * a * env, 0.06 * a * env, 0];
    case "wdol":
      return [0.13 * a * env, 0, 0];
  }
}

/** Mikro-ruchy życia: suma niewspółmiernych sinusów (bez okresowości widocznej gołym okiem). */
export function mikroRuch(t: number, skala: number): [number, number, number] {
  return [
    skala * (0.5 * Math.sin(t * 0.37) + 0.3 * Math.sin(t * 1.13 + 1.7) + 0.2 * Math.sin(t * 2.71 + 0.4)),
    skala * (0.6 * Math.sin(t * 0.29 + 2.1) + 0.3 * Math.sin(t * 0.97 + 0.8) + 0.1 * Math.sin(t * 3.1)),
    skala * 0.4 * (Math.sin(t * 0.23 + 1.1) + 0.5 * Math.sin(t * 0.83)),
  ];
}

/** Planista mrugnięć: zwraca otwarcie powiek 0..1 (1 = zamknięte) i planuje kolejne mrugnięcie. */
export class Mruganie {
  private nastepne = 1.5;
  private trwaOd = -1;
  private podwojne = false;

  wartosc(t: number, mrugCo: [number, number]): number {
    const CZAS = 0.17;
    if (this.trwaOd < 0 && t >= this.nastepne) {
      this.trwaOd = t;
      this.podwojne = Math.random() < 0.18;
    }
    if (this.trwaOd >= 0) {
      const f = (t - this.trwaOd) / CZAS;
      if (f <= 1) return Math.sin(Math.PI * f);
      if (this.podwojne && f <= 2.2) {
        const f2 = (f - 1.2) / 1.0;
        return f2 >= 0 && f2 <= 1 ? Math.sin(Math.PI * f2) : 0;
      }
      this.trwaOd = -1;
      this.nastepne = t + mrugCo[0] + Math.random() * (mrugCo[1] - mrugCo[0]);
    }
    return 0;
  }
}
