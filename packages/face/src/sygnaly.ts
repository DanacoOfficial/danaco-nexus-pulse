// @nexus-ziko/face — sygnały rozmowy dla twarzy, czytane co klatkę (bez przerenderowań React): harmonogram ust,
// bramka mowy z odtwarzania dźwięku, poziom głosu użytkownika i chwila jego ostatniej wiadomości.
import type { HarmonogramMowy } from "./harmonogram";

export interface SygnalyTwarzy {
  /** wizemy ust w czasie (z dźwięku albo z tekstu odpowiedzi) */
  harmonogram: HarmonogramMowy;
  /** klient właśnie odtwarza mowę asystenta (bramka mowy po stronie klienta) */
  mowiAudio: () => boolean;
  /** poziom głosu użytkownika z mikrofonu 0..1 */
  poziomUzytkownika: () => number;
  /** performance.now() ostatniej wiadomości użytkownika (tekst albo transkrypcja) — mikroreakcja twarzy */
  wiadomoscUzytkownikaMs: number;
}

/** Geometria głowy w scenie (jednostki świata) dla kadrowania kamery: oczy, czubek, broda, szerokość. */
export interface GeometriaGlowy {
  oczy: [number, number, number];
  gora: number;
  dol: number;
  szerokosc: number;
}
