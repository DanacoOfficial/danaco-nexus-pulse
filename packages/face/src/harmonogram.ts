// @nexus-ziko/face — harmonogram mowy: zdania → wizemy ust w czasie zegara strony (performance.now). Dwa źródła czasu:
// dźwięk (zdanie rozciągnięte na długość odtwarzanego fragmentu TTS) albo sam tekst (tempo ok. 13 głosek/s, pauzy na
// przecinkach i końcach zdań). Wspólny dla obu twarzy: awatar ARKit czyta wagi wizem, model glTF — otwarcie żuchwy.
// Czysta logika bez React i three (testowalna).
import { akcentSlowa, LipsyncPl, type Wizema, WIZEMY } from "./lipsync-pl";

export interface ZdarzenieWizemy {
  wizema: Wizema;
  /** start i długość w ms zegara strony */
  t: number;
  d: number;
  /** siła szczytowa 0..1 */
  sila: number;
}

/** Tempo mowy bez dźwięku: ms na jednostkę względną głoski (≈ 13 głosek/s). */
export const MS_NA_GLOSKE = 1000 / 13;
/** Pauza po zdaniu w trybie tekstowym. */
export const PAUZA_ZDANIA_MS = 250;

/** Otwarcie żuchwy dla wizemy (model bez wizem: tylko klucz jawOpen). */
export const OTWARCIE_ZUCHWY: Record<Wizema, number> = {
  sil: 0, PP: 0.02, FF: 0.12, TH: 0.25, DD: 0.32, kk: 0.4, CH: 0.3, SS: 0.22, nn: 0.28, RR: 0.38,
  aa: 1, E: 0.62, I: 0.42, O: 0.8, U: 0.45,
};

const SAMOGLOSKI_W: ReadonlySet<Wizema> = new Set<Wizema>(["aa", "E", "I", "O", "U"]);

/** Siła szczytowa wizemy: wargi zamknięte (PP/FF) wyraźnie, samogłoski umiarkowanie (naturalne, nie „krzyczące”
 * usta), głoski językowe słabiej — nałożone na samogłoskę wysuwały język z otwartych ust. */
function silaWizemy(v: Wizema): number {
  if (v === "PP" || v === "FF") return 0.85;
  if (SAMOGLOSKI_W.has(v)) return 0.62;
  if (v === "DD" || v === "nn" || v === "TH") return 0.3;
  if (v === "kk") return 0.38;
  return 0.55;
}

/** Obwiednia wizemy: narastanie przed startem, szczyt chwilę po starcie, wygaszanie po końcu (jak w TalkingHead). */
function obwiednia(z: ZdarzenieWizemy, teraz: number): number {
  const a = z.t - Math.min(60, (2 * z.d) / 3);
  const b = z.t + Math.min(25, z.d / 2);
  const c = z.t + z.d;
  const e = z.t + z.d + Math.min(60, z.d / 2);
  if (teraz <= a || teraz >= e) return 0;
  const gladko = (x: number): number => x * x * (3 - 2 * x);
  if (teraz < b) return z.sila * gladko((teraz - a) / (b - a));
  if (teraz <= c) return z.sila;
  return z.sila * (1 - gladko((teraz - c) / (e - c)));
}

export class HarmonogramMowy {
  private readonly lipsync = new LipsyncPl();
  private zdarzenia: ZdarzenieWizemy[] = [];
  private akcenty: number[] = [];
  /** koniec ostatniego zaplanowanego zdania (ms zegara strony) */
  koniecMs = 0;
  /** rośnie przy każdej zmianie planu (twarz wie, że zaczęło się nowe zdanie) */
  wersja = 0;

  /**
   * Dodaje zdanie. `startMs` — kiedy zaczyna brzmieć (zegar strony); `czasMs` — długość dźwięku, gdy jest
   * (zdanie rozciągnięte na dźwięk bez ciszy na brzegach); bez dźwięku tempo tekstowe. Zwraca koniec zdania.
   */
  dodaj(tekst: string, startMs: number, czasMs?: number): number {
    const slowa = this.lipsync.preProcessText(tekst).split(" ").filter(Boolean);
    const plan: { v: Wizema; t: number; d: number }[] = [];
    const akc: number[] = [];
    let t = 0;
    slowa.forEach((slowo, i) => {
      const w = this.lipsync.wordsToVisemes(slowo);
      const a = akcentSlowa(w);
      w.visemes.forEach((v, j) => {
        plan.push({ v, t: t + w.times[j]!, d: w.durations[j]! });
        if (j === a) akc.push(t + w.times[j]!);
      });
      const ost = w.visemes.length - 1;
      t += ost >= 0 ? w.times[ost]! + w.durations[ost]! : 0;
      // przerwa między słowami; dłuższa po przecinku i średniku
      if (i < slowa.length - 1) t += /[,;:–—]$/.test(slowo) ? 2.5 : 0.35;
    });
    if (plan.length === 0 || t <= 0) return Math.max(this.koniecMs, startMs);

    let skala = MS_NA_GLOSKE;
    let poczatek = startMs;
    let koniec = startMs + t * skala;
    if (czasMs && czasMs > 200) {
      // TTS ma ciszę na początku i końcu fragmentu: mowa zajmuje środek dźwięku
      const przed = Math.min(110, czasMs * 0.04);
      const po = Math.min(320, czasMs * 0.1);
      skala = Math.max(35, (czasMs - przed - po) / t);
      poczatek = startMs + przed;
      koniec = startMs + czasMs;
    } else {
      koniec += PAUZA_ZDANIA_MS;
    }
    const ostatni = this.zdarzenia.at(-1)?.t ?? -Infinity;
    for (const p of plan) {
      this.zdarzenia.push({ wizema: p.v, t: poczatek + p.t * skala, d: Math.max(40, p.d * skala), sila: silaWizemy(p.v) });
    }
    for (const a of akc) this.akcenty.push(poczatek + a * skala);
    // zdanie wstawione przed już zaplanowanym (np. dźwięk przyszedł szybciej) — utrzymaj porządek czasu
    if (poczatek < ostatni) {
      this.zdarzenia.sort((x, y) => x.t - y.t);
      this.akcenty.sort((x, y) => x - y);
    }
    this.koniecMs = Math.max(this.koniecMs, koniec);
    this.wersja += 1;
    return koniec;
  }

  /** Zdanie w tempie tekstowym zaraz po poprzednim (albo od teraz). */
  dodajTekst(tekst: string, teraz: number): number {
    return this.dodaj(tekst, Math.max(teraz, this.koniecMs));
  }

  wyczysc(): void {
    this.zdarzenia = [];
    this.akcenty = [];
    this.koniecMs = 0;
    this.wersja += 1;
  }

  /** Czy usta mają teraz mówić (bramka mowy z harmonogramu). */
  aktywny(teraz: number): boolean {
    return teraz < this.koniecMs && this.zdarzenia.length > 0;
  }

  /** Wagi wizem w chwili `teraz` (0..1); wizemy nieużywane = 0. Stare zdarzenia są usuwane. */
  probka(teraz: number, wynik: Record<Wizema, number> = pustaProbka()): Record<Wizema, number> {
    for (const v of WIZEMY) wynik[v] = 0;
    let usun = 0;
    for (const z of this.zdarzenia) {
      if (z.t + z.d + 80 < teraz) {
        usun += 1;
        continue;
      }
      if (z.t - 80 > teraz) break;
      const w = obwiednia(z, teraz);
      if (w > wynik[z.wizema]) wynik[z.wizema] = w;
    }
    // zdarzenia są posortowane po czasie w obrębie zdania; zdania dochodzą chronologicznie
    if (usun > 32) this.zdarzenia = this.zdarzenia.filter((z) => z.t + z.d + 80 >= teraz);
    return wynik;
  }

  /** Otwarcie żuchwy 0..1 (model z samym jawOpen). */
  otwarcie(teraz: number): number {
    const p = this.probka(teraz, this.bufor);
    let o = 0;
    for (const v of WIZEMY) o = Math.max(o, p[v] * OTWARCIE_ZUCHWY[v]);
    return o;
  }

  /** Rytm mowy: impuls 0..1 na akcentowanej sylabie (przedostatniej), do skinień i ruchu głowy w takt. */
  akcent(teraz: number): number {
    let a = 0;
    for (const t of this.akcenty) {
      const dt = teraz - t;
      if (dt < -60) break;
      if (dt > 450) continue;
      a = Math.max(a, dt < 0 ? 1 + dt / 60 : Math.exp(-dt / 160));
    }
    if (this.akcenty.length > 64 && this.akcenty[0]! < teraz - 1000) this.akcenty = this.akcenty.filter((t) => t >= teraz - 1000);
    return a;
  }

  private bufor = pustaProbka();
}

export function pustaProbka(): Record<Wizema, number> {
  return Object.fromEntries(WIZEMY.map((v) => [v, 0])) as Record<Wizema, number>;
}
